-- SQL schema for the voting app (MySQL)
-- Create database and tables. Run: mysql -u root -p < db.sql  OR create database first and then import.

CREATE DATABASE IF NOT EXISTS voting CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE voting;

-- Voters
CREATE TABLE IF NOT EXISTS voters (
  voter_id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  password VARCHAR(255) NOT NULL,
  voted TINYINT(1) DEFAULT 0
) ENGINE=InnoDB;

-- Admins
CREATE TABLE IF NOT EXISTS admins (
  username VARCHAR(64) PRIMARY KEY,
  password VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

-- Elections
CREATE TABLE IF NOT EXISTS elections (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  active TINYINT(1) DEFAULT 1
) ENGINE=InnoDB;

-- Candidates
CREATE TABLE IF NOT EXISTS candidates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  election_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Votes
CREATE TABLE IF NOT EXISTS votes (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  voter_id VARCHAR(64) NOT NULL,
  election_id INT NOT NULL,
  candidate_id INT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (voter_id) REFERENCES voters(voter_id) ON DELETE CASCADE,
  FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE,
  FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Example seed data (for testing) -- change passwords and values as needed
INSERT IGNORE INTO admins (username, password) VALUES ('admin', 'adminpass');

INSERT IGNORE INTO voters (voter_id, name, password, voted) VALUES
  ('voter1', 'Alice', 'password1', 0),
  ('voter2', 'Bob', 'password2', 0);

INSERT IGNORE INTO elections (id, name, active) VALUES (1, 'Student Council 2026', 1);
INSERT IGNORE INTO candidates (election_id, name) VALUES (1, 'Candidate A'), (1, 'Candidate B');
