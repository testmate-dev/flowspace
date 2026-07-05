/*
  # Seed cafe data

  Inserts sample cafe records for the cafe finder feature.
*/

INSERT INTO cafes (name, address, city, rating, wifi_speed, noise_level, has_power_outlets, has_wifi, image_url, tags) VALUES
  ('The Grind House', '123 Main St', 'San Francisco', 4.8, 'Fast (100+ Mbps)', 'quiet', true, true, 'https://images.pexels.com/photos/1695052/pexels-photo-1695052.jpeg?auto=compress&cs=tinysrgb&w=800', ARRAY['specialty coffee', 'coworking friendly', 'natural light']),
  ('Brew & Code', '456 Market St', 'San Francisco', 4.6, 'Very Fast (500+ Mbps)', 'moderate', true, true, 'https://images.pexels.com/photos/683039/pexels-photo-683039.jpeg?auto=compress&cs=tinysrgb&w=800', ARRAY['developer hangout', 'standing desks', 'good espresso']),
  ('Morning Pages', '789 Valencia St', 'San Francisco', 4.5, 'Moderate (50 Mbps)', 'quiet', true, true, 'https://images.pexels.com/photos/1407846/pexels-photo-1407846.jpeg?auto=compress&cs=tinysrgb&w=800', ARRAY['writers favorite', 'cozy', 'journals available']),
  ('Pixel & Pour', '321 Mission St', 'San Francisco', 4.7, 'Fast (100+ Mbps)', 'moderate', true, true, 'https://images.pexels.com/photos/2074130/pexels-photo-2074130.jpeg?auto=compress&cs=tinysrgb&w=800', ARRAY['design community', 'open late', 'cold brew']),
  ('The Deep Work Den', '654 Hayes St', 'San Francisco', 4.9, 'Very Fast (500+ Mbps)', 'quiet', true, true, 'https://images.pexels.com/photos/3184465/pexels-photo-3184465.jpeg?auto=compress&cs=tinysrgb&w=800', ARRAY['focus friendly', 'noise canceling', 'private booths']),
  ('Harbor Roast', '987 Embarcadero', 'San Francisco', 4.4, 'Fast (100+ Mbps)', 'moderate', true, true, 'https://images.pexels.com/photos/1024359/pexels-photo-1024359.jpeg?auto=compress&cs=tinysrgb&w=800', ARRAY['waterfront view', 'breakfast menu', 'pet friendly']),
  ('The Analog Cafe', '147 Castro St', 'San Francisco', 4.3, 'Moderate (50 Mbps)', 'loud', false, true, 'https://images.pexels.com/photos/2067628/pexels-photo-2067628.jpeg?auto=compress&cs=tinysrgb&w=800', ARRAY['vinyl records', 'social vibe', 'live music']),
  ('Syntax & Sip', '258 Folsom St', 'San Francisco', 4.6, 'Very Fast (500+ Mbps)', 'quiet', true, true, 'https://images.pexels.com/photos/1170659/pexels-photo-1170659.jpeg?auto=compress&cs=tinysrgb&w=800', ARRAY['tech crowd', 'all day seating', 'USB ports']),
  ('Rooftop Roasters', '369 Geary St', 'San Francisco', 4.5, 'Fast (100+ Mbps)', 'moderate', true, true, 'https://images.pexels.com/photos/1134189/pexels-photo-1134189.jpeg?auto=compress&cs=tinysrgb&w=800', ARRAY['rooftop seating', 'city views', 'artisan beans']),
  ('Focus Flow', '741 Divisadero St', 'San Francisco', 4.7, 'Very Fast (500+ Mbps)', 'quiet', true, true, 'https://images.pexels.com/photos/6177645/pexels-photo-6177645.jpeg?auto=compress&cs=tinysrgb&w=800', ARRAY['productivity focused', 'booking required', 'premium wifi']),
  ('The Commons', '852 Page St', 'San Francisco', 4.2, 'Moderate (50 Mbps)', 'moderate', true, true, 'https://images.pexels.com/photos/2253643/pexels-photo-2253643.jpeg?auto=compress&cs=tinysrgb&w=800', ARRAY['community events', 'book swap', 'garden patio']),
  ('Night Owl Espresso', '963 Haight St', 'San Francisco', 4.4, 'Fast (100+ Mbps)', 'moderate', true, true, 'https://images.pexels.com/photos/1998634/pexels-photo-1998634.jpeg?auto=compress&cs=tinysrgb&w=800', ARRAY['open until midnight', 'late night coding', 'strong espresso'])
ON CONFLICT DO NOTHING;
