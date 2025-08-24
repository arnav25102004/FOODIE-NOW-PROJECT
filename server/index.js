const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const multer = require('multer');
const nodemailer = require('nodemailer');
const { body, validationResult } = require('express-validator');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Static serving for uploaded files
const uploadsDir = path.join(__dirname, 'uploads');
const profileDir = path.join(uploadsDir, 'profiles');
fs.mkdirSync(profileDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// Multer storage
const storage = multer.diskStorage({
	destination: function (req, file, cb) {
		cb(null, profileDir);
	},
	filename: function (req, file, cb) {
		const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
		const safeName = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
		cb(null, uniqueSuffix + '-' + safeName);
	}
});
const upload = multer({ storage });

// MySQL connection pool
let pool;
async function initDb() {
	pool = await mysql.createPool({
		host: process.env.DB_HOST || 'localhost',
		user: process.env.DB_USER || 'root',
		password: process.env.DB_PASSWORD || '',
		database: process.env.DB_NAME || 'foodienow',
		waitForConnections: true,
		connectionLimit: 10,
		queueLimit: 0
	});
	await pool.query(`CREATE TABLE IF NOT EXISTS users (
		id INT AUTO_INCREMENT PRIMARY KEY,
		name VARCHAR(100) NOT NULL,
		email VARCHAR(150) NOT NULL UNIQUE,
		phone VARCHAR(20) NOT NULL,
		profile_picture VARCHAR(255),
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	)`);
	await pool.query(`CREATE TABLE IF NOT EXISTS orders (
		id INT AUTO_INCREMENT PRIMARY KEY,
		user_email VARCHAR(150) NOT NULL,
		items JSON NOT NULL,
		total DECIMAL(10,2) NOT NULL,
		address VARCHAR(255) NOT NULL,
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	)`);
	console.log('MySQL connected and tables ensured.');
}

// Nodemailer transporter
function createTransporter() {
	const transporter = nodemailer.createTransport({
		service: process.env.EMAIL_SERVICE || 'gmail',
		auth: {
			user: process.env.EMAIL_USER,
			pass: process.env.EMAIL_PASS
		}
	});
	return transporter;
}

// Health check
app.get('/api/health', async (req, res) => {
	try {
		const [rows] = await pool.query('SELECT 1 AS ok');
		res.json({ ok: rows[0].ok === 1 });
	} catch (err) {
		res.status(500).json({ error: 'DB not ready', details: err.message });
	}
});

// Users CRUD
app.post(
	'/api/users',
	upload.single('profilePicture'),
	[
		body('name').isLength({ min: 2 }).withMessage('Name is required'),
		body('email').isEmail().withMessage('Valid email required'),
		body('phone').isLength({ min: 6 }).withMessage('Phone required')
	],
	async (req, res) => {
		const errors = validationResult(req);
		if (!errors.isEmpty()) {
			if (req.file) fs.unlink(req.file.path, () => {});
			return res.status(400).json({ errors: errors.array() });
		}
		try {
			const { name, email, phone } = req.body;
			const profilePath = req.file ? `/uploads/profiles/${path.basename(req.file.path)}` : null;
			await pool.query('INSERT INTO users (name, email, phone, profile_picture) VALUES (?, ?, ?, ?)', [
				name,
				email,
				phone,
				profilePath
			]);

			// Send registration email
			const transporter = createTransporter();
			await transporter.sendMail({
				from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
				to: email,
				subject: 'Registration Successful - FoodieNow',
				html: `<h2>Welcome, ${name}!</h2><p>Your registration at <b>FoodieNow</b> was successful.</p>`
			});

			res.status(201).json({ message: 'User registered successfully' });
		} catch (err) {
			if (req.file) fs.unlink(req.file.path, () => {});
			res.status(500).json({ error: err.message });
		}
	}
);

app.get('/api/users', async (req, res) => {
	try {
		const [rows] = await pool.query('SELECT * FROM users ORDER BY id DESC');
		res.json(rows);
	} catch (err) {
		res.status(500).json({ error: err.message });
	}
});

app.get('/api/users/:id', async (req, res) => {
	try {
		const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
		if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
		res.json(rows[0]);
	} catch (err) {
		res.status(500).json({ error: err.message });
	}
});

app.put('/api/users/:id', upload.single('profilePicture'), async (req, res) => {
	const { name, email, phone } = req.body;
	try {
		const [currentRows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
		if (currentRows.length === 0) {
			if (req.file) fs.unlink(req.file.path, () => {});
			return res.status(404).json({ error: 'User not found' });
		}
		let profilePath = currentRows[0].profile_picture;
		if (req.file) {
			if (profilePath) {
				const existingPath = path.join(__dirname, profilePath.replace('/uploads/', 'uploads/'));
				fs.unlink(existingPath, () => {});
			}
			profilePath = `/uploads/profiles/${path.basename(req.file.path)}`;
		}
		await pool.query('UPDATE users SET name = ?, email = ?, phone = ?, profile_picture = ? WHERE id = ?', [
			name ?? currentRows[0].name,
			email ?? currentRows[0].email,
			phone ?? currentRows[0].phone,
			profilePath,
			req.params.id
		]);
		res.json({ message: 'User updated' });
	} catch (err) {
		if (req.file) fs.unlink(req.file.path, () => {});
		res.status(500).json({ error: err.message });
	}
});

app.delete('/api/users/:id', async (req, res) => {
	try {
		const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
		if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
		if (rows[0].profile_picture) {
			const existingPath = path.join(__dirname, rows[0].profile_picture.replace('/uploads/', 'uploads/'));
			fs.unlink(existingPath, () => {});
		}
		await pool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
		res.json({ message: 'User deleted' });
	} catch (err) {
		res.status(500).json({ error: err.message });
	}
});

// Orders
app.post('/api/orders', [
	body('userEmail').isEmail(),
	body('items').isArray({ min: 1 }),
	body('total').isFloat({ gt: 0 }),
	body('address').isLength({ min: 5 })
], async (req, res) => {
	const errors = validationResult(req);
	if (!errors.isEmpty()) {
		return res.status(400).json({ errors: errors.array() });
	}
	try {
		const { userEmail, items, total, address } = req.body;
		await pool.query('INSERT INTO orders (user_email, items, total, address) VALUES (?, ?, ?, ?)', [
			userEmail,
			JSON.stringify(items),
			total,
			address
		]);

		const transporter = createTransporter();
		const itemsHtml = items.map(i => `<li>${i.name} x ${i.qty} - ₹${i.price}</li>`).join('');
		await transporter.sendMail({
			from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
			to: userEmail,
			subject: 'Order Confirmation - FoodieNow',
			html: `<h2>Thanks for your order!</h2><p>We received your order with total <b>₹${total}</b>.</p><p><b>Delivery to:</b> ${address}</p><ul>${itemsHtml}</ul>`
		});

		res.status(201).json({ message: 'Order placed and email sent' });
	} catch (err) {
		res.status(500).json({ error: err.message });
	}
});

app.get('/api/orders', async (req, res) => {
	try {
		const [rows] = await pool.query('SELECT * FROM orders ORDER BY id DESC');
		res.json(rows);
	} catch (err) {
		res.status(500).json({ error: err.message });
	}
});

// Start server after DB ready
initDb()
	.then(() => {
		app.listen(PORT, () => {
			console.log(`Server running on http://localhost:${PORT}`);
		});
	})
	.catch((err) => {
		console.error('Failed to init DB', err);
		process.exit(1);
	});