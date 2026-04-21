require('dotenv').config();
const express = require('express');
const axios = require('axios');
const db = require('./config/db');
const cors = require('cors');

const app = express();

// 1. MIDDLEWARE
app.use(cors());
app.use(express.json());

// --- ROLE 1: CONSUMER (Memesan Barang & Agregasi Data) ---
app.post('/orders', async (req, res) => {
    const { user_id, product, total_price } = req.body;

    // Validasi input minimal sebelum memproses ke database :
    if (!user_id || !product) {
        return res.status(400).json({ message: "Data tidak lengkap (user_id dan product wajib diisi)." });
    }

    try {
        // 1. Verifikasi User ke User-Service (Port 8001) :
        const userUrl = `${process.env.USER_SERVICE_URL || 'http://localhost:8001'}/users/${user_id}`;
        const userResponse = await axios.get(userUrl);
        
        // Jika User ditemukan, lanjutkan proses :
        if (userResponse.data) {
            // 2. Simpan Order Baru ke Database :
            const [result] = await db.query(
                'INSERT INTO orders (user_id, product, total_price) VALUES (?, ?, ?)',
                [user_id, product, total_price]
            );

            // 3.Ambil Seluruh Riwayat Belanja User (Aggregation) :
            const [allOrders] = await db.query(
                'SELECT id, product, total_price, created_at FROM orders WHERE user_id = ? ORDER BY id DESC', 
                [user_id]
            );
            
            // 4. Response Final dengan Data Lengkap
            return res.status(201).json({ 
                status: 'Success',
                message: 'Order berhasil dibuat!', 
                order_id: result.insertId,
                // Data dari Service 8001 :
                customer_info: userResponse.data,

                // Data dari Service 8002 :
                full_history: allOrders
            });
        }
    } catch (error) {
        // Logika Objektif :
        res.status(404).json({ 
            status: 'Error',
            message: 'Gagal membuat order. User ID tidak valid atau User-Service offline.',
            error: error.message 
        });
    }
});

// --- ROLE 2: PROVIDER (Histori Belanja untuk Service Lain) ---
app.get('/orders/user/:userId', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM orders WHERE user_id = ?', [req.params.userId]);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// --- ROLE 3: MAINTENANCE (Menghapus Histori) ---
app.delete('/orders/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const [result] = await db.query('DELETE FROM orders WHERE id = ?', [id]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Histori tidak ditemukan" });
        }

        res.json({ message: "Histori order berhasil dihapus" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/orders/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const [rows] = await db.query('SELECT * FROM orders WHERE id = ?', [id]);

        if (rows.length === 0) {
            return res.status(404).json({ message: "Order tidak ditemukan" });
        }

        // Mengembalikan hanya 1 object order :
        res.json(rows[0])
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

const PORT = process.env.PORT || 8002;
app.listen(PORT, () => {
    console.log(`===========================================`);
    console.log(`Order-Service aktif di http://localhost:${PORT}`);
    console.log(`Menghubungkan ke User-Service di Port 8001`);
    console.log(`===========================================`);
});