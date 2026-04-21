const USER_BASE_URL = "http://localhost:8001";
const ORDER_BASE_URL = "http://localhost:8002";

// 1. FUNGSI MENGAMBIL DATA DASHBOARD
async function getDashboardData() {
    const userId = document.getElementById('userIdInput').value;
    const infoDiv = document.getElementById('userInfo');
    const historyList = document.getElementById('orderHistory');

    if (!userId) {
        return Swal.fire({
            icon: 'error',
            title: 'Oops...',
            text: 'Masukkan User ID terlebih dahulu!',
            confirmButtonColor: '#4f46e5'
        });
    }

    try {
        const response = await fetch(`${USER_BASE_URL}/users/${userId}/dashboard`);
        const data = await response.json();

        if (response.ok) {
            infoDiv.classList.remove('hidden');
            document.getElementById('userName').innerText = data.profile.nama;
            document.getElementById('userEmail').innerText = data.profile.email;

            historyList.innerHTML = "";
            
            if (Array.isArray(data.history) && data.history.length > 0) {
                const itemsHtml = data.history.map(order => `
                    <div class="flex justify-between items-center p-4 bg-slate-50 rounded-xl border border-slate-100 hover:shadow-sm transition mb-2">
                        <div class="flex flex-col">
                            <span class="font-bold text-slate-700">${order.product}</span>
                            <span class="text-indigo-600 font-black">Rp ${Number(order.total_price).toLocaleString('id-ID')}</span>
                        </div>
                        <button onclick="deleteOrder(${order.id})" 
                                class="text-xs bg-red-100 text-red-600 px-3 py-2 rounded-lg hover:bg-red-600 hover:text-white transition font-bold">
                            HAPUS
                        </button>
                    </div>
                `).join('');
                
                historyList.innerHTML = itemsHtml;
            } else {
                const message = typeof data.history === 'string' ? data.history : "Belum ada riwayat transaksi.";
                historyList.innerHTML = `<p class="text-slate-400 italic text-sm p-4 text-center bg-slate-50 rounded-xl">${message}</p>`;
            }
        } else {
            Swal.fire('Gagal', data.message || "User tidak ditemukan!", 'error');
        }
    } catch (error) {
        Swal.fire('Server Offline', 'Koneksi gagal ke Port 8001. Pastikan User-Service berjalan.', 'error');
    }
}

// 2. FUNGSI MENGHAPUS DATA ORDER (DELETE)
async function deleteOrder(orderId) {
    const result = await Swal.fire({
        title: 'Hapus Histori?',
        text: "Data yang dihapus tidak bisa dikembalikan!",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#4f46e5',
        cancelButtonColor: '#ef4444',
        confirmButtonText: 'Ya, Hapus!',
        cancelButtonText: 'Batal'
    });

    if (result.isConfirmed) {
        try {
            const response = await fetch(`${ORDER_BASE_URL}/orders/${orderId}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                Swal.fire({
                    icon: 'success',
                    title: 'Berhasil!',
                    text: 'Histori belanja telah dihapus.',
                    timer: 1500,
                    showConfirmButton: false
                });
                getDashboardData();
            } else {
                Swal.fire('Gagal', 'Tidak dapat menghapus data.', 'error');
            }
        } catch (error) {
            Swal.fire('Error', 'Koneksi gagal ke Port 8002.', 'error');
        }
    }
}

// 3. FUNGSI MEMBUAT ORDER BARU (POST)
async function submitOrder() {
    const user_id = document.getElementById('orderUserId').value;
    const product = document.getElementById('productName').value;
    const total_price = document.getElementById('totalPrice').value;
    const statusDiv = document.getElementById('orderStatus');

    if (!user_id || !product || !total_price) {
        return Swal.fire('Lengkapi Form', 'Semua input wajib diisi!', 'info');
    }

    // Tampilkan loading state
    Swal.showLoading();

    try {
        const response = await fetch(`${ORDER_BASE_URL}/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id, product, total_price })
        });

        const result = await response.json();
        
        if (response.ok) {
            Swal.fire({
                icon: 'success',
                title: 'Transaksi Sukses',
                text: `Order dicatat untuk user: ${result.customer_info.nama}`,
                confirmButtonColor: '#10b981'
            });

            // Reset form
            document.getElementById('productName').value = "";
            document.getElementById('totalPrice').value = "";
            
            // Sync dashboard jika ID yang sama sedang dilihat
            if (document.getElementById('userIdInput').value == user_id) getDashboardData();
        } else {
            Swal.fire('Transaksi Gagal', result.message || 'Cek kembali ID User.', 'error');
        }
    } catch (error) {
        Swal.fire('Error', 'Koneksi gagal ke Port 8002!', 'error');
    }
}