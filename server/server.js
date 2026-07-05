import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { WebSocketServer, WebSocket } from 'ws';
import http from 'http';
import crypto from 'crypto';
import dotenv from 'dotenv';
import db from './db.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;
const jwtSecret = process.env.JWT_SECRET || 'flowspace-secret-key-12345!';

app.use(cors());
app.use(express.json());

// ----------------------------------------
// WEB SOCKETS SETUP FOR REALTIME NOTIFS
// ----------------------------------------
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

// Map of userId -> Set of active WebSocket connections
const userConnections = new Map();

wss.on('connection', (ws, req, userId) => {
  if (!userId) {
    ws.close(1008, 'Unauthorized');
    return;
  }
  
  if (!userConnections.has(userId)) {
    userConnections.set(userId, new Set());
  }
  userConnections.get(userId).add(ws);

  ws.on('close', () => {
    const conns = userConnections.get(userId);
    if (conns) {
      conns.delete(ws);
      if (conns.size === 0) {
        userConnections.delete(userId);
      }
    }
  });
});

// Upgrade HTTP to WS
server.on('upgrade', (request, socket, head) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  const token = url.searchParams.get('token');

  if (!token) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }

  try {
    const decoded = jwt.verify(token, jwtSecret);
    const userId = decoded.id;
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request, userId);
    });
  } catch (err) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
  }
});

// Broadcast helper
function sendRealtimeNotification(userId, notification) {
  const conns = userConnections.get(userId);
  if (conns) {
    const payload = JSON.stringify({ type: 'insert', notification });
    conns.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    });
  }
}

// Helper to insert notifications & broadcast them
async function createAndBroadcastNotification(userId, title, message, type = 'info') {
  const id = crypto.randomUUID();
  const notif = {
    id,
    user_id: userId,
    title,
    message,
    type,
    read: false,
    created_at: new Date().toISOString()
  };

  try {
    await db.query(
      'INSERT INTO notifications (id, user_id, title, message, type, \`read\`) VALUES (?, ?, ?, ?, ?, ?)',
      [notif.id, notif.user_id, notif.title, notif.message, notif.type, false]
    );
    sendRealtimeNotification(userId, notif);
    return notif;
  } catch (err) {
    console.error('Error creating notification:', err);
  }
}

// ----------------------------------------
// AUTHENTICATION MIDDLEWARE
// ----------------------------------------
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token missing' });
  }

  jwt.verify(token, jwtSecret, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// ----------------------------------------
// ROUTES
// ----------------------------------------

// Auth API
app.post('/api/auth/register', async (req, res) => {
  const { email, password, fullName } = req.body;
  if (!email || !password || !fullName) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  try {
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const userId = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);

    // Create user & profile in transaction
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        'INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)',
        [userId, email, passwordHash]
      );
      await conn.query(
        'INSERT INTO profiles (id, full_name, role) VALUES (?, ?, ?)',
        [userId, fullName, 'user']
      );
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    const token = jwt.sign({ id: userId, email }, jwtSecret, { expiresIn: '7d' });
    
    // Auto insert welcome notifications
    await createAndBroadcastNotification(
      userId,
      'Welcome to FlowSpace!',
      'Your productivity workspace is ready. Start by adding your first task.',
      'success'
    );
    await createAndBroadcastNotification(
      userId,
      'Cafe Finder Available',
      'Discover coworking-friendly cafes near you with wifi ratings and noise levels.',
      'info'
    );

    res.status(201).json({
      token,
      user: { id: userId, email },
      profile: { id: userId, full_name: fullName, role: 'user', avatar_url: '' }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    const user = users[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    const [profiles] = await db.query('SELECT * FROM profiles WHERE id = ?', [user.id]);
    const profile = profiles[0] || { id: user.id, full_name: 'User', role: 'user', avatar_url: '' };

    const token = jwt.sign({ id: user.id, email: user.email }, jwtSecret, { expiresIn: '7d' });

    res.json({
      token,
      user: { id: user.id, email: user.email },
      profile
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error during login' });
  }
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const [profiles] = await db.query('SELECT * FROM profiles WHERE id = ?', [req.user.id]);
    if (profiles.length === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    res.json({
      user: { id: req.user.id, email: req.user.email },
      profile: profiles[0]
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching user session' });
  }
});

// Tasks API
app.get('/api/tasks', authenticateToken, async (req, res) => {
  const { status, priority, search, page = '0', limit = '10' } = req.query;
  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);
  const offset = pageNum * limitNum;

  try {
    let sql = 'SELECT * FROM tasks WHERE user_id = ?';
    const params = [req.user.id];

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }
    if (priority) {
      sql += ' AND priority = ?';
      params.push(priority);
    }
    if (search) {
      sql += ' AND title LIKE ?';
      params.push(`%${search}%`);
    }

    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limitNum, offset);

    const [tasks] = await db.query(sql, params);
    
    // Format dates nicely
    const formattedTasks = tasks.map((t) => ({
      ...t,
      due_date: t.due_date ? t.due_date.toISOString().split('T')[0] : null
    }));

    res.json(formattedTasks);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error loading tasks' });
  }
});

app.post('/api/tasks', authenticateToken, async (req, res) => {
  const { title, description, status = 'todo', priority = 'medium', due_date } = req.body;
  if (!title) {
    return res.status(400).json({ error: 'Title is required' });
  }

  try {
    const id = crypto.randomUUID();
    const formattedDueDate = due_date || null;
    await db.query(
      'INSERT INTO tasks (id, user_id, title, description, status, priority, due_date) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, req.user.id, title, description, status, priority, formattedDueDate]
    );

    // If status is 'done', maybe trigger success notification
    if (status === 'done') {
      await createAndBroadcastNotification(
        req.user.id,
        'Task Completed!',
        `Nice work! You completed "${title}".`,
        'success'
      );
    }

    res.status(201).json({
      id,
      user_id: req.user.id,
      title,
      description,
      status,
      priority,
      due_date: formattedDueDate,
      created_at: new Date().toISOString()
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error creating task' });
  }
});

app.put('/api/tasks/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { title, description, status, priority, due_date } = req.body;

  try {
    const [tasks] = await db.query('SELECT * FROM tasks WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (tasks.length === 0) {
      return res.status(404).json({ error: 'Task not found or unauthorized' });
    }

    const currentTask = tasks[0];
    const updatedTitle = title !== undefined ? title : currentTask.title;
    const updatedDescription = description !== undefined ? description : currentTask.description;
    const updatedStatus = status !== undefined ? status : currentTask.status;
    const updatedPriority = priority !== undefined ? priority : currentTask.priority;
    const updatedDueDate = due_date !== undefined ? due_date : currentTask.due_date;

    await db.query(
      'UPDATE tasks SET title = ?, description = ?, status = ?, priority = ?, due_date = ? WHERE id = ?',
      [updatedTitle, updatedDescription, updatedStatus, updatedPriority, updatedDueDate, id]
    );

    // Trigger notification if newly marked done
    if (status === 'done' && currentTask.status !== 'done') {
      await createAndBroadcastNotification(
        req.user.id,
        'Task Completed!',
        `Nice work! You completed "${updatedTitle}".`,
        'success'
      );
    }

    res.json({
      id,
      user_id: req.user.id,
      title: updatedTitle,
      description: updatedDescription,
      status: updatedStatus,
      priority: updatedPriority,
      due_date: updatedDueDate ? new Date(updatedDueDate).toISOString().split('T')[0] : null
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error updating task' });
  }
});

app.delete('/api/tasks/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const [result] = await db.query('DELETE FROM tasks WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Task not found or unauthorized' });
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error deleting task' });
  }
});

// Cafes API
app.get('/api/cafes', authenticateToken, async (req, res) => {
  try {
    const [cafes] = await db.query('SELECT * FROM cafes ORDER BY rating DESC');
    const formattedCafes = cafes.map((c) => ({
      ...c,
      tags: c.tags ? JSON.parse(c.tags) : [],
      rating: parseFloat(c.rating),
      has_power_outlets: Boolean(c.has_power_outlets),
      has_wifi: Boolean(c.has_wifi)
    }));
    res.json(formattedCafes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error fetching cafes' });
  }
});

app.get('/api/cafes/favorites', authenticateToken, async (req, res) => {
  try {
    const [favorites] = await db.query('SELECT cafe_id FROM cafe_favorites WHERE user_id = ?', [req.user.id]);
    res.json(favorites.map((f) => f.cafe_id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error fetching favorites' });
  }
});

app.post('/api/cafes/favorites', authenticateToken, async (req, res) => {
  const { cafe_id } = req.body;
  if (!cafe_id) {
    return res.status(400).json({ error: 'Cafe ID is required' });
  }

  try {
    const id = crypto.randomUUID();
    await db.query(
      'INSERT INTO cafe_favorites (id, user_id, cafe_id) VALUES (?, ?, ?)',
      [id, req.user.id, cafe_id]
    );
    res.status(201).json({ id, user_id: req.user.id, cafe_id });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Already favorited' });
    }
    console.error(err);
    res.status(500).json({ error: 'Error favoriting cafe' });
  }
});

app.delete('/api/cafes/favorites/:cafeId', authenticateToken, async (req, res) => {
  const { cafeId } = req.params;
  try {
    await db.query('DELETE FROM cafe_favorites WHERE user_id = ? AND cafe_id = ?', [req.user.id, cafeId]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error removing favorite' });
  }
});

// Notifications API
app.get('/api/notifications', authenticateToken, async (req, res) => {
  try {
    const [notifications] = await db.query(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20',
      [req.user.id]
    );
    const formatted = notifications.map((n) => ({
      ...n,
      read: Boolean(n.read),
      created_at: n.created_at.toISOString()
    }));
    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error fetching notifications' });
  }
});

app.put('/api/notifications/read-all', authenticateToken, async (req, res) => {
  try {
    await db.query('UPDATE notifications SET \`read\` = true WHERE user_id = ? AND \`read\` = false', [req.user.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error updating notifications' });
  }
});

app.put('/api/notifications/read/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('UPDATE notifications SET \`read\` = true WHERE id = ? AND user_id = ?', [id, req.user.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error updating notification' });
  }
});

app.delete('/api/notifications/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM notifications WHERE id = ? AND user_id = ?', [id, req.user.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error deleting notification' });
  }
});

// Start server
server.listen(port, () => {
  console.log(`Express API & WebSockets server listening on port ${port}`);
});
