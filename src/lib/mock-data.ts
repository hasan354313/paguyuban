import {
  type House, type User, type DuesBill, type CashTransaction,
  type JimpitanSession, type JimpitanLog, type InventoryItem,
  type InventoryLoan, type Announcement, type PatrolSchedule, type PatrolAttendance,
  type AuditLog, type RoleHistory, type DashboardSummary, type ChartDataPoint,
  type AppNotification, type PatrolDay
} from "@/lib/types";

const PATROL_DAY_LIST: PatrolDay[] = ["senin", "selasa", "rabu", "kamis", "jumat", "sabtu", "minggu"];

// ============================================================================
// HOUSES
// ============================================================================
export const mockHouses: House[] = Array.from({ length: 30 }, (_, i) => {
  const block = i < 10 ? "A" : i < 20 ? "B" : "C";
  const num = String((i % 10) + 1).padStart(2, "0");
  const isEmpty = i === 14 || i === 28;
  const isUnassigned = isEmpty || i === 25 || i === 26 || i === 29;
  return {
    id: `house-${i + 1}`,
    block_number: `${block}-${num}`,
    head_of_family: [
      "Budi Santoso", "Siti Rahayu", "Ahmad Fauzi", "Dewi Lestari", "Rudi Hartono",
      "Ratna Sari", "Eko Prasetyo", "Sri Wahyuni", "Hendra Gunawan", "Yuni Astuti",
      "Agus Setiawan", "Rina Marlina", "Doni Saputra", "Nita Wulandari", "Bambang Sugiarto",
      "Lina Handayani", "Farhan Ramadhan", "Mega Puspita", "Joko Widodo", "Ani Yudhoyono",
      "Sigit Purnomo", "Dian Kartika", "Wahyu Hidayat", "Fitri Nurjanah", "Irfan Maulana",
      "Nurul Hikmah", "Bayu Adi", "Citra Dewi", "Reza Firmansyah", "Putri Amelia",
    ][i],
    qr_token: `QR-${block}${num}-${String(1000 + i)}`,
    status: isEmpty ? "empty" : "occupied",
    phone_wa: `0812${String(10000000 + i).substring(1)}`,
    patrol_group: isUnassigned ? null : PATROL_DAY_LIST[i % 7],
  };
});

// ============================================================================
// USERS
// ============================================================================
function makeUsername(name: string, block: string): string {
  return `${name.toLowerCase().trim().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, ".")}.${block.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
}

export const mockUsers: User[] = [
  { id: "usr-1", house_id: "house-1", username: makeUsername("Budi Santoso", "A-01"), full_name: "Budi Santoso", email: "budi@paguyuban.id", phone_wa: "081200000001", role: "ketua", is_active: true, created_at: "2024-01-01T00:00:00Z" },
  { id: "usr-2", house_id: "house-2", username: makeUsername("Siti Rahayu", "A-02"), full_name: "Siti Rahayu", email: "siti@paguyuban.id", phone_wa: "081200000002", role: "wakil", is_active: true, created_at: "2024-01-01T00:00:00Z" },
  { id: "usr-3", house_id: "house-3", username: makeUsername("Ahmad Fauzi", "A-03"), full_name: "Ahmad Fauzi", email: "ahmad@paguyuban.id", phone_wa: "081200000003", role: "sekretaris", is_active: true, created_at: "2024-01-01T00:00:00Z" },
  { id: "usr-4", house_id: "house-4", username: makeUsername("Dewi Lestari", "A-04"), full_name: "Dewi Lestari", email: "dewi@paguyuban.id", phone_wa: "081200000004", role: "sekretaris", is_active: true, created_at: "2024-01-01T00:00:00Z" },
  { id: "usr-5", house_id: "house-5", username: makeUsername("Rudi Hartono", "A-05"), full_name: "Rudi Hartono", email: "rudi@paguyuban.id", phone_wa: "081200000005", role: "bendahara", is_active: true, created_at: "2024-01-01T00:00:00Z" },
  { id: "usr-6", house_id: "house-6", username: makeUsername("Ratna Sari", "A-06"), full_name: "Ratna Sari", email: "ratna@paguyuban.id", phone_wa: "081200000006", role: "bendahara", is_active: true, created_at: "2024-01-01T00:00:00Z" },
  { id: "usr-7", house_id: "house-7", username: makeUsername("Eko Prasetyo", "A-07"), full_name: "Eko Prasetyo", email: "eko@paguyuban.id", phone_wa: "081200000007", role: "inventaris", is_active: true, created_at: "2024-01-01T00:00:00Z" },
  ...Array.from({ length: 20 }, (_, i) => {
    const house = mockHouses[i + 7];
    return {
      id: `usr-${i + 8}`,
      house_id: house.id,
      username: makeUsername(house.head_of_family, house.block_number),
      full_name: house.head_of_family,
      email: `warga${i + 1}@paguyuban.id`,
      phone_wa: `08120000000${i + 8}`,
      role: "warga" as const,
      is_active: true,
      created_at: "2024-01-15T00:00:00Z",
    };
  }),
];

// ============================================================================
// DUES BILLS
// ============================================================================
const months2024 = ["2024-01", "2024-02", "2024-03", "2024-04", "2024-05", "2024-06", "2024-07", "2024-08", "2024-09", "2024-10", "2024-11", "2024-12"];
export const mockDuesBills: DuesBill[] = mockHouses
  .filter((h) => h.status === "occupied")
  .flatMap((house, hi) =>
    months2024.map((month, mi) => {
      const isPaid =
        mi < 10
          ? true
          : mi === 10
          ? house.id !== "house-8" && hi % 5 !== 0
          : house.id !== "house-8" && hi % 3 === 0;
      return {
        id: `dues-${house.id}-${month}`,
        house_id: house.id,
        period_month: month,
        amount: 50000,
        status: (isPaid ? "paid" : "unpaid") as "paid" | "unpaid",
        paid_at: isPaid ? `${month}-15T10:00:00Z` : null,
        received_by: isPaid ? (hi % 2 === 0 ? "usr-5" : "usr-6") : null,
        house,
      };
    })
  );

// ============================================================================
// CASH TRANSACTIONS
// ============================================================================
export const mockCashTransactions: CashTransaction[] = [
  { id: "txn-1", category_id: 1, type: "income", amount: 1400000, description: "Iuran bulanan Oktober 2024 (28 rumah x Rp 50.000)", proof_image_url: null, status: "approved", reference_type: "dues", reference_id: null, created_by: "usr-5", approved_by: null, transaction_date: "2024-10-15" },
  { id: "txn-2", category_id: 2, type: "income", amount: 87000, description: "Jimpitan ronda malam 10 Nov 2024", proof_image_url: null, status: "approved", reference_type: "jimpitan", reference_id: "js-1", created_by: "usr-5", approved_by: null, transaction_date: "2024-11-11" },
  { id: "txn-3", category_id: 7, type: "expense", amount: 350000, description: "Gaji satpam bulan Oktober", proof_image_url: "/uploads/nota-satpam-okt.jpg", status: "approved", reference_type: "manual", reference_id: null, created_by: "usr-5", approved_by: "usr-1", transaction_date: "2024-10-30" },
  { id: "txn-4", category_id: 8, type: "expense", amount: 150000, description: "Pembelian kantong sampah 2 pak", proof_image_url: "/uploads/nota-sampah.jpg", status: "approved", reference_type: "manual", reference_id: null, created_by: "usr-6", approved_by: null, transaction_date: "2024-11-05" },
  { id: "txn-5", category_id: 9, type: "expense", amount: 750000, description: "Perbaikan pompa air taman depan", proof_image_url: "/uploads/nota-pompa.jpg", status: "pending", reference_type: "manual", reference_id: null, created_by: "usr-5", approved_by: null, transaction_date: "2024-11-20" },
  { id: "txn-6", category_id: 10, type: "expense", amount: 1200000, description: "Dekorasi acara 17 Agustus 2024", proof_image_url: "/uploads/nota-17agustus.jpg", status: "approved", reference_type: "manual", reference_id: null, created_by: "usr-6", approved_by: "usr-1", transaction_date: "2024-08-10" },
  { id: "txn-7", category_id: 1, type: "income", amount: 1150000, description: "Iuran bulanan November 2024 (23 rumah x Rp 50.000)", proof_image_url: null, status: "approved", reference_type: "dues", reference_id: null, created_by: "usr-5", approved_by: null, transaction_date: "2024-11-15" },
  { id: "txn-8", category_id: 3, type: "income", amount: 200000, description: "Sewa tenda untuk acara Blok B", proof_image_url: null, status: "approved", reference_type: "inventory_fee", reference_id: null, created_by: "usr-7", approved_by: null, transaction_date: "2024-11-18" },
  { id: "txn-9", category_id: 7, type: "expense", amount: 350000, description: "Gaji satpam bulan November", proof_image_url: "/uploads/nota-satpam-nov.jpg", status: "approved", reference_type: "manual", reference_id: null, created_by: "usr-5", approved_by: "usr-1", transaction_date: "2024-11-30" },
  { id: "txn-10", category_id: 11, type: "expense", amount: 450000, description: "Pembelian lampu jalan baru 3 unit", proof_image_url: "/uploads/nota-lampu.jpg", status: "pending", reference_type: "manual", reference_id: null, created_by: "usr-6", approved_by: null, transaction_date: "2024-12-01" },
];

// ============================================================================
// JIMPITAN SESSIONS & LOGS
// ============================================================================
export const mockJimpitanSessions: JimpitanSession[] = [
  { id: "js-1", patrol_date: "2024-11-10", closed_by: "usr-8", total_amount: 87000, status: "verified", verified_by: "usr-5", verified_at: "2024-11-11T08:00:00Z" },
  { id: "js-2", patrol_date: "2024-11-11", closed_by: "usr-9", total_amount: 92000, status: "verified", verified_by: "usr-5", verified_at: "2024-11-12T09:00:00Z" },
  { id: "js-3", patrol_date: "2024-11-12", closed_by: "usr-10", total_amount: 78000, status: "waiting_handover", verified_by: null, verified_at: null },
  { id: "js-4", patrol_date: "2024-11-13", closed_by: null, total_amount: 45000, status: "open", verified_by: null, verified_at: null },
];

export const mockJimpitanLogs: JimpitanLog[] = mockHouses
  .filter((h) => h.status === "occupied")
  .slice(0, 20)
  .map((house, i) => ({
    id: `jl-${i + 1}`,
    session_id: "js-1",
    house_id: house.id,
    scanned_by: "usr-8",
    amount: i % 5 === 0 ? 0 : [1000, 2000, 2000, 5000][i % 4],
    is_empty: i % 5 === 0,
    scanned_at: `2024-11-10T${String(19 + Math.floor(i / 10)).padStart(2, "0")}:${String(i * 3).padStart(2, "0")}:00Z`,
    house,
  }));

// ============================================================================
// PATROL SCHEDULES
// ============================================================================
export const mockPatrolSchedules: PatrolSchedule[] = [
  { id: "ps-1", patrol_date: "2024-11-10", user_id: "usr-8", created_by: "usr-3" },
  { id: "ps-2", patrol_date: "2024-11-10", user_id: "usr-12", created_by: "usr-3" },
  { id: "ps-3", patrol_date: "2024-11-11", user_id: "usr-9", created_by: "usr-3" },
  { id: "ps-4", patrol_date: "2024-11-11", user_id: "usr-15", created_by: "usr-3" },
  { id: "ps-5", patrol_date: "2024-11-12", user_id: "usr-10", created_by: "usr-3" },
  { id: "ps-6", patrol_date: "2024-11-12", user_id: "usr-18", created_by: "usr-3" },
  { id: "ps-7", patrol_date: "2024-11-13", user_id: "usr-11", created_by: "usr-3" },
  { id: "ps-8", patrol_date: "2024-11-13", user_id: "usr-20", created_by: "usr-3" },
];

// ============================================================================
// PATROL ATTENDANCES (ABSENSI RONDA)
// ============================================================================
export const mockPatrolAttendances: PatrolAttendance[] = [
  { id: "pa-1", patrol_date: "2024-11-10", user_id: "usr-8", status: "hadir", check_in_time: "22:05", notes: "Hadir tepat waktu, keliling blok A-C", recorded_by: "usr-3" },
  { id: "pa-2", patrol_date: "2024-11-10", user_id: "usr-12", status: "hadir", check_in_time: "22:10", notes: "Hadir", recorded_by: "usr-3" },
  { id: "pa-3", patrol_date: "2024-11-11", user_id: "usr-9", status: "hadir", check_in_time: "22:00", notes: "Hadir & jaga pos utama", recorded_by: "usr-3" },
  { id: "pa-4", patrol_date: "2024-11-11", user_id: "usr-15", status: "izin", check_in_time: null, notes: "Izin sakit demam, sudah konfirmasi ke Sekretaris", recorded_by: "usr-3" },
  { id: "pa-5", patrol_date: "2024-11-12", user_id: "usr-10", status: "hadir", check_in_time: "22:15", notes: "Hadir", recorded_by: "usr-3" },
  { id: "pa-6", patrol_date: "2024-11-12", user_id: "usr-18", status: "alfa", check_in_time: null, notes: "Tidak hadir tanpa keterangan", recorded_by: "usr-3" },
  { id: "pa-7", patrol_date: "2024-11-13", user_id: "usr-11", status: "hadir", check_in_time: "22:03", notes: "Hadir", recorded_by: "usr-3" },
  { id: "pa-8", patrol_date: "2024-11-13", user_id: "usr-20", status: "izin", check_in_time: null, notes: "Dinas luar kota", recorded_by: "usr-4" },
];

// ============================================================================
// INVENTORY
// ============================================================================
export const mockInventoryItems: InventoryItem[] = [
  { id: "inv-1", asset_code: "TND-001", name: "Tenda Kerucut 3x3m", total_qty: 5, available_qty: 3, damaged_qty: 0, location: "Gudang RT 01", rental_fee: 100000 },
  { id: "inv-2", asset_code: "TND-002", name: "Tenda Plafon 4x6m", total_qty: 2, available_qty: 1, damaged_qty: 0, location: "Gudang RT 01", rental_fee: 200000 },
  { id: "inv-3", asset_code: "KRS-001", name: "Kursi Lipat Plastik", total_qty: 100, available_qty: 80, damaged_qty: 5, location: "Gudang RT 01", rental_fee: 2000 },
  { id: "inv-4", asset_code: "MJA-001", name: "Meja Lipat Panjang", total_qty: 20, available_qty: 15, damaged_qty: 1, location: "Gudang RT 01", rental_fee: 10000 },
  { id: "inv-5", asset_code: "SND-001", name: "Sound System + Mic", total_qty: 1, available_qty: 1, damaged_qty: 0, location: "Pos Keamanan", rental_fee: 150000 },
  { id: "inv-6", asset_code: "GEN-001", name: "Genset 2200W", total_qty: 1, available_qty: 0, damaged_qty: 0, location: "Gudang RT 01", rental_fee: 100000 },
  { id: "inv-7", asset_code: "ALT-001", name: "Alat Kerja Bakti Set", total_qty: 3, available_qty: 3, damaged_qty: 0, location: "Gudang RT 01", rental_fee: 0 },
  { id: "inv-8", asset_code: "TRP-001", name: "Terpal 6x8m", total_qty: 4, available_qty: 4, damaged_qty: 0, location: "Gudang RT 01", rental_fee: 50000 },
];

export const mockInventoryLoans: InventoryLoan[] = [
  { id: "loan-1", item_id: "inv-1", borrower_id: "usr-10", qty: 2, loan_date: "2024-11-15", due_date: "2024-11-17", returned_at: "2024-11-17T16:00:00Z", status: "returned", damage_fee: 0, damage_fee_status: "none", damage_fee_notes: null, handled_by: "usr-7" },
  { id: "loan-2", item_id: "inv-3", borrower_id: "usr-12", qty: 20, loan_date: "2024-11-18", due_date: "2024-11-20", returned_at: null, status: "borrowed", damage_fee: 0, damage_fee_status: "none", damage_fee_notes: null, handled_by: "usr-7" },
  { id: "loan-3", item_id: "inv-6", borrower_id: "usr-15", qty: 1, loan_date: "2024-11-20", due_date: "2024-11-22", returned_at: null, status: "borrowed", damage_fee: 0, damage_fee_status: "none", damage_fee_notes: null, handled_by: "usr-7" },
  { id: "loan-4", item_id: "inv-5", borrower_id: "usr-20", qty: 1, loan_date: "2024-11-25", due_date: "2024-11-25", returned_at: null, status: "requested", damage_fee: 0, damage_fee_status: "none", damage_fee_notes: null, handled_by: null },
  { id: "loan-5", item_id: "inv-2", borrower_id: "usr-18", qty: 1, loan_date: "2024-11-22", due_date: "2024-11-24", returned_at: null, status: "approved", damage_fee: 0, damage_fee_status: "none", damage_fee_notes: null, handled_by: "usr-7" },
  { id: "loan-6", item_id: "inv-4", borrower_id: "usr-8", qty: 2, loan_date: "2024-11-10", due_date: "2024-11-12", returned_at: "2024-11-14T10:00:00Z", status: "returned", damage_fee: 50000, damage_fee_status: "unpaid", damage_fee_notes: "Terlambat 2 hari & 1 engsel meja bengkok", handled_by: "usr-7" },
];

// ============================================================================
// ANNOUNCEMENTS
// ============================================================================
export const mockAnnouncements: Announcement[] = [
  { id: "ann-1", title: "Jadwal Kerja Bakti Bulanan", content: "Kerja bakti bulanan akan dilaksanakan pada hari Minggu, 24 November 2024 pukul 07.00 WIB. Dimohon seluruh warga untuk berpartisipasi. Peralatan disediakan dari inventaris paguyuban.", created_by: "usr-3", approved_by: "usr-1", published_at: "2024-11-18T08:00:00Z" },
  { id: "ann-2", title: "Reminder: Pembayaran Iuran Bulan November", content: "Bagi warga yang belum membayar iuran bulan November 2024, dimohon segera menghubungi Bendahara 1 (Rudi) atau Bendahara 2 (Ratna). Iuran sebesar Rp 50.000/bulan (Rp 10.000 Uang Kas Warga + Rp 40.000 Uang Kebersihan).", created_by: "usr-4", approved_by: null, published_at: "2024-11-20T09:00:00Z" },
  { id: "ann-3", title: "Perbaikan Jalan Blok C", content: "Informasi untuk warga Blok C: Perbaikan jalan akan dilakukan mulai tanggal 25-27 November 2024. Mohon kendaraan diparkir di luar area perbaikan.", created_by: "usr-3", approved_by: "usr-1", published_at: "2024-11-22T10:00:00Z" },
];

// ============================================================================
// AUDIT LOGS
// ============================================================================
export const mockAuditLogs: AuditLog[] = [
  { id: "al-1", user_id: "usr-5", action: "CREATE", table_name: "cash_transactions", record_id: "txn-5", old_values: null, new_values: { amount: 750000, description: "Perbaikan pompa air" }, created_at: "2024-11-20T14:30:00Z" },
  { id: "al-2", user_id: "usr-1", action: "APPROVE", table_name: "cash_transactions", record_id: "txn-3", old_values: { status: "pending" }, new_values: { status: "approved" }, created_at: "2024-10-30T16:00:00Z" },
  { id: "al-3", user_id: "usr-7", action: "UPDATE", table_name: "inventory_items", record_id: "inv-3", old_values: { damaged_qty: 3 }, new_values: { damaged_qty: 5 }, created_at: "2024-11-19T11:00:00Z" },
  { id: "al-4", user_id: "usr-3", action: "CREATE", table_name: "patrol_schedules", record_id: "ps-7", old_values: null, new_values: { patrol_date: "2024-11-13", user_id: "usr-11" }, created_at: "2024-11-10T08:00:00Z" },
  { id: "al-5", user_id: "usr-1", action: "TRANSFER_ROLE", table_name: "users", record_id: "usr-7", old_values: { role: "warga" }, new_values: { role: "inventaris" }, created_at: "2024-01-01T10:00:00Z" },
];

// ============================================================================
// ROLE HISTORIES
// ============================================================================
export const mockRoleHistories: RoleHistory[] = [
  { id: "rh-1", user_id: "usr-1", role: "ketua", assigned_by: "usr-1", started_at: "2024-01-01T00:00:00Z", ended_at: null },
  { id: "rh-2", user_id: "usr-2", role: "wakil", assigned_by: "usr-1", started_at: "2024-01-01T00:00:00Z", ended_at: null },
  { id: "rh-3", user_id: "usr-5", role: "bendahara", assigned_by: "usr-1", started_at: "2024-01-01T00:00:00Z", ended_at: null },
];

// ============================================================================
// DASHBOARD SUMMARY
// ============================================================================
export const mockDashboardSummary: DashboardSummary = {
  total_saldo: 15_750_000,
  pemasukan_bulan_ini: 2_987_000,
  pengeluaran_bulan_ini: 1_100_000,
  jimpitan_minggu_ini: 302_000,
  aset_dipinjam: 3,
  total_rumah: 30,
  warga_aktif: 28,
  iuran_lunas_bulan_ini: 25,
  iuran_belum_bulan_ini: 3,
};

export const mockChartData: ChartDataPoint[] = [
  { month: "Jan", pemasukan: 2800000, pengeluaran: 850000 },
  { month: "Feb", pemasukan: 2900000, pengeluaran: 1200000 },
  { month: "Mar", pemasukan: 2850000, pengeluaran: 950000 },
  { month: "Apr", pemasukan: 2800000, pengeluaran: 1100000 },
  { month: "Mei", pemasukan: 2900000, pengeluaran: 800000 },
  { month: "Jun", pemasukan: 2750000, pengeluaran: 1500000 },
  { month: "Jul", pemasukan: 2800000, pengeluaran: 900000 },
  { month: "Agu", pemasukan: 3100000, pengeluaran: 2200000 },
  { month: "Sep", pemasukan: 2850000, pengeluaran: 1000000 },
  { month: "Okt", pemasukan: 3000000, pengeluaran: 1350000 },
  { month: "Nov", pemasukan: 2987000, pengeluaran: 1100000 },
  { month: "Des", pemasukan: 0, pengeluaran: 450000 },
];

// ============================================================================
// NOTIFICATIONS
// ============================================================================
export const mockNotifications: AppNotification[] = [
  { id: "notif-1", title: "Pengeluaran Menunggu Persetujuan", message: "Perbaikan pompa air - Rp 750.000 perlu persetujuan Ketua", type: "warning", read: false, created_at: "2024-11-20T14:30:00Z" },
  { id: "notif-2", title: "Jimpitan Belum Disetor", message: "Sesi ronda 12 Nov masih menunggu serah terima ke Bendahara", type: "warning", read: false, created_at: "2024-11-13T08:00:00Z" },
  { id: "notif-3", title: "Peminjaman Baru", message: "Warga B-10 mengajukan peminjaman Sound System", type: "info", read: false, created_at: "2024-11-25T07:00:00Z" },
  { id: "notif-4", title: "Iuran Bulan November", message: "3 rumah belum membayar iuran November 2024", type: "info", read: true, created_at: "2024-11-22T10:00:00Z" },
  { id: "notif-5", title: "Barang Belum Dikembalikan", message: "Genset dipinjam oleh Blok B-05 sudah melewati batas waktu", type: "error", read: false, created_at: "2024-11-23T08:00:00Z" },
];
