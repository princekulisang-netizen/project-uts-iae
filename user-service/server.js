require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const mysql = require('mysql2/promise');

const app = express();

app.use(cors());
app.use(express.json());

const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: 'user_db'
});

app.get('/users', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT id, nama, email FROM users');
        res.json(rows); 
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// --- ROLE: PROVIDER ---
app.get('/users/:id', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT id, nama, email FROM users WHERE id = ?', [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ message: 'User tidak ditemukan' });
        res.json(rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// --- ROLE: CONSUMER ---
app.get('/users/:id/dashboard', async (req, res) => {
    const userId = req.params.id;
    
    try {
        // 1. Profil Internal :
        const [userRows] = await db.query('SELECT id, nama, email FROM users WHERE id = ?', [userId]);
        
        if (userRows.length === 0) {
            return res.status(404).json({ message: 'User tidak ditemukan di database' });
        }

        const profileData = userRows[0];
        let shoppingHistory = [];

        // 2. Ambil Histori (External Call)
        try {
            const orderUrl = `${process.env.ORDER_SERVICE_URL || 'http://localhost:8002'}/orders/user/${userId}`;
            const response = await axios.get(orderUrl, { timeout: 2000 });
            shoppingHistory = response.data;
        } catch (orderError) {
            console.error("Order Service Error:", orderError.message);
            // Tetap lanjut, tapi history kosong atau message
            shoppingHistory = "Riwayat tidak tersedia (Order Service Offline)";
        }

        // 3. Response Selalu Mengirim Object Profile yang Valid
        res.json({
            status: "Success",
            // Object {id, nama, email} :
            profile: profileData,
            history: shoppingHistory
        });

    } catch (error) {
        console.error("Main Dashboard Error:", error.message);
        res.status(500).json({ message: "Internal Server Error" });
    }
});

// Tambah costumer
app.post('/users', async (req, res) => {
    const { id, nama, email } = req.body;

    if (!email || !email.includes('@')) {
        return res.status(400).json({ 
            error: "Format email tidak valid! Harus mengandung '@'" 
        });
    }

    try {
        await db.query('INSERT INTO users (id, nama, email) VALUES (?, ?, ?)', [id, nama, email]);
        res.status(201).json({ message: "User berhasil didaftarkan!" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/users/:id', async (req, res) => {
    const userId = req.params.id;
    try {
        const [result] = await db.query('DELETE FROM users WHERE id = ?', [userId]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "User tidak ditemukan" });
        }
        
        res.json({ message: `User dengan ID ${userId} berhasil dihapus` });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

const PORT = process.env.PORT || 8001;
app.listen(PORT, () => {
    console.log(`User-Service berjalan di http://localhost:${PORT}`);
});