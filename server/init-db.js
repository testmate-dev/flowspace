import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

dotenv.config();

const dbHost = process.env.DB_HOST || 'localhost';
const dbUser = process.env.DB_USER || 'root';
const dbPassword = process.env.DB_PASSWORD || '';
const dbName = process.env.DB_NAME || 'flowspace';
const dbPort = parseInt(process.env.DB_PORT || '3306', 10);

async function init() {
  console.log('Connecting to MySQL/MariaDB database server at', `${dbHost}:${dbPort}...`);

  // Skipping automatic database creation. Assumes the database already exists.
  // The script will now connect directly to the existing database.

  // 2. Connect to the created database to setup schema
  console.log(`Connecting to database "${dbName}"...`);
  const db = await mysql.createConnection({
    host: dbHost,
    user: dbUser,
    password: dbPassword,
    port: dbPort,
    database: dbName,
  });

  try {
    console.log('Creating tables...');

    // Users table
    await db.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(36) PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB;
    `);

    // Profiles table
    await db.query(`
      CREATE TABLE IF NOT EXISTS profiles (
        id VARCHAR(36) PRIMARY KEY,
        full_name VARCHAR(255) NOT NULL DEFAULT '',
        avatar_url TEXT NULL,
        role VARCHAR(50) NOT NULL DEFAULT 'user',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB;
    `);

    // Tasks table
    await db.query(`
      CREATE TABLE IF NOT EXISTS tasks (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        title VARCHAR(255) NOT NULL DEFAULT '',
        description TEXT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'todo',
        priority VARCHAR(50) NOT NULL DEFAULT 'medium',
        due_date DATE NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
        INDEX tasks_user_id_idx (user_id),
        INDEX tasks_created_at_idx (created_at DESC)
      ) ENGINE=InnoDB;
    `);

    // Notifications table
    await db.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        title VARCHAR(255) NOT NULL DEFAULT '',
        message TEXT NOT NULL,
        type VARCHAR(50) NOT NULL DEFAULT 'info',
        \`read\` BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
        INDEX notifications_user_id_idx (user_id),
        INDEX notifications_created_at_idx (created_at DESC)
      ) ENGINE=InnoDB;
    `);

    // Cafes table
    await db.query(`
      CREATE TABLE IF NOT EXISTS cafes (
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(255) NOT NULL DEFAULT '',
        address VARCHAR(255) NOT NULL DEFAULT '',
        city VARCHAR(255) NOT NULL DEFAULT '',
        rating DECIMAL(2,1) DEFAULT 4.0,
        wifi_speed VARCHAR(100) DEFAULT 'Fast',
        noise_level VARCHAR(50) DEFAULT 'moderate',
        has_power_outlets BOOLEAN DEFAULT true,
        has_wifi BOOLEAN DEFAULT true,
        image_url TEXT NULL,
        tags TEXT NULL, -- Stored as JSON string e.g. ["tag1", "tag2"]
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB;
    `);

    // Cafe Favorites table
    await db.query(`
      CREATE TABLE IF NOT EXISTS cafe_favorites (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        cafe_id VARCHAR(36) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
        FOREIGN KEY (cafe_id) REFERENCES cafes(id) ON DELETE CASCADE,
        UNIQUE KEY user_cafe_uniq (user_id, cafe_id)
      ) ENGINE=InnoDB;
    `);

    console.log('Tables created successfully.');

    // -------------------------------------------------
    // Demo account (for quick login in the UI)
    // -------------------------------------------------
    const demoEmail = 'demo@flowspace.com';
    const demoPassword = 'demo123';
    const demoId = 'demo-user-id'; // static ID for repeatable runs
    // Check if demo user already exists
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [demoEmail]);
    if (existing.length === 0) {
      const passwordHash = await bcrypt.hash(demoPassword, 10);
      await db.query('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)', [demoId, demoEmail, passwordHash]);
      await db.query('INSERT INTO profiles (id, full_name, role) VALUES (?, ?, ?)', [demoId, 'Demo User', 'user']);
      console.log('Demo account created: email=demo@flowspace.com password=demo123');
    } else {
      console.log('Demo account already exists');
    }

    // 3. Seed Cafes if table is empty      
    const seedCafes = [
      {
        name: 'The Grind House',
        address: '123 Main St',
        city: 'San Francisco',
        rating: 4.8,
        wifi_speed: 'Fast (100+ Mbps)',
        noise_level: 'quiet',
        has_power_outlets: true,
        has_wifi: true,
        image_url: 'https://images.pexels.com/photos/1695052/pexels-photo-1695052.jpeg?auto=compress&cs=tinysrgb&w=800',
        tags: ['specialty coffee', 'coworking friendly', 'natural light']
      },
      {
        name: 'Brew & Code',
        address: '456 Market St',
        city: 'San Francisco',
        rating: 4.6,
        wifi_speed: 'Very Fast (500+ Mbps)',
        noise_level: 'moderate',
        has_power_outlets: true,
        has_wifi: true,
        image_url: 'https://images.pexels.com/photos/683039/pexels-photo-683039.jpeg?auto=compress&cs=tinysrgb&w=800',
        tags: ['developer hangout', 'standing desks', 'good espresso']
      },
      {
        name: 'Morning Pages',
        address: '789 Valencia St',
        city: 'San Francisco',
        rating: 4.5,
        wifi_speed: 'Moderate (50 Mbps)',
        noise_level: 'quiet',
        has_power_outlets: true,
        has_wifi: true,
        image_url: 'https://images.pexels.com/photos/1407846/pexels-photo-1407846.jpeg?auto=compress&cs=tinysrgb&w=800',
        tags: ['writers favorite', 'cozy', 'journals available']
      },
      {
        name: 'Pixel & Pour',
        address: '321 Mission St',
        city: 'San Francisco',
        rating: 4.7,
        wifi_speed: 'Fast (100+ Mbps)',
        noise_level: 'moderate',
        has_power_outlets: true,
        has_wifi: true,
        image_url: 'https://images.pexels.com/photos/2074130/pexels-photo-2074130.jpeg?auto=compress&cs=tinysrgb&w=800',
        tags: ['design community', 'open late', 'cold brew']
      },
      {
        name: 'The Deep Work Den',
        address: '654 Hayes St',
        city: 'San Francisco',
        rating: 4.9,
        wifi_speed: 'Very Fast (500+ Mbps)',
        noise_level: 'quiet',
        has_power_outlets: true,
        has_wifi: true,
        image_url: 'https://images.pexels.com/photos/3184465/pexels-photo-3184465.jpeg?auto=compress&cs=tinysrgb&w=800',
        tags: ['focus friendly', 'noise canceling', 'private booths']
      },
      {
        name: 'Harbor Roast',
        address: '987 Embarcadero',
        city: 'San Francisco',
        rating: 4.4,
        wifi_speed: 'Fast (100+ Mbps)',
        noise_level: 'moderate',
        has_power_outlets: true,
        has_wifi: true,
        image_url: 'https://images.pexels.com/photos/1024359/pexels-photo-1024359.jpeg?auto=compress&cs=tinysrgb&w=800',
        tags: ['waterfront view', 'breakfast menu', 'pet friendly']
      },
      {
        name: 'The Analog Cafe',
        address: '147 Castro St',
        city: 'San Francisco',
        rating: 4.3,
        wifi_speed: 'Moderate (50 Mbps)',
        noise_level: 'loud',
        has_power_outlets: false,
        has_wifi: true,
        image_url: 'https://images.pexels.com/photos/2067628/pexels-photo-2067628.jpeg?auto=compress&cs=tinysrgb&w=800',
        tags: ['vinyl records', 'social vibe', 'live music']
      },
      {
        name: 'Syntax & Sip',
        address: '258 Folsom St',
        city: 'San Francisco',
        rating: 4.6,
        wifi_speed: 'Very Fast (500+ Mbps)',
        noise_level: 'quiet',
        has_power_outlets: true,
        has_wifi: true,
        image_url: 'https://images.pexels.com/photos/1170659/pexels-photo-1170659.jpeg?auto=compress&cs=tinysrgb&w=800',
        tags: ['tech crowd', 'all day seating', 'USB ports']
      },
      {
        name: 'Rooftop Roasters',
        address: '369 Geary St',
        city: 'San Francisco',
        rating: 4.5,
        wifi_speed: 'Fast (100+ Mbps)',
        noise_level: 'moderate',
        has_power_outlets: true,
        has_wifi: true,
        image_url: 'https://images.pexels.com/photos/1134189/pexels-photo-1134189.jpeg?auto=compress&cs=tinysrgb&w=800',
        tags: ['rooftop seating', 'city views', 'artisan beans']
      },
      {
        name: 'Focus Flow',
        address: '741 Divisadero St',
        city: 'San Francisco',
        rating: 4.7,
        wifi_speed: 'Very Fast (500+ Mbps)',
        noise_level: 'quiet',
        has_power_outlets: true,
        has_wifi: true,
        image_url: 'https://images.pexels.com/photos/6177645/pexels-photo-6177645.jpeg?auto=compress&cs=tinysrgb&w=800',
        tags: ['productivity focused', 'booking required', 'premium wifi']
      },
      {
        name: 'The Commons',
        address: '852 Page St',
        city: 'San Francisco',
        rating: 4.2,
        wifi_speed: 'Moderate (50 Mbps)',
        noise_level: 'moderate',
        has_power_outlets: true,
        has_wifi: true,
        image_url: 'https://images.pexels.com/photos/2253643/pexels-photo-2253643.jpeg?auto=compress&cs=tinysrgb&w=800',
        tags: ['community events', 'book swap', 'garden patio']
      },
      {
        name: 'Night Owl Espresso',
        address: '963 Haight St',
        city: 'San Francisco',
        rating: 4.4,
        wifi_speed: 'Fast (100+ Mbps)',
        noise_level: 'moderate',
        has_power_outlets: true,
        has_wifi: true,
        image_url: 'https://images.pexels.com/photos/1998634/pexels-photo-1998634.jpeg?auto=compress&cs=tinysrgb&w=800',
        tags: ['open until midnight', 'late night coding', 'strong espresso']
      }
    ];

    for (const cafe of seedCafes) {
      await db.query(
        'INSERT INTO cafes (id, name, address, city, rating, wifi_speed, noise_level, has_power_outlets, has_wifi, image_url, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          crypto.randomUUID(),
          cafe.name,
          cafe.address,
          cafe.city,
          cafe.rating,
          cafe.wifi_speed,
          cafe.noise_level,
          cafe.has_power_outlets,
          cafe.has_wifi,
          cafe.image_url,
          JSON.stringify(cafe.tags)
        ]
      );
    }
        console.log('Seed data inserted successfully.');

    console.log('Database initialization completed successfully!');
  }
  catch (err) {
  console.error('Error initializing database tables:', err.message);
}
finally {
  await db.end();
}
}

init();
