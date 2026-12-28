-- 015_multi_payment_accounts.sql
-- Mendukung multi rekening bank dan multi e-wallet pada konfigurasi_pembayaran
-- Tetap menjaga kolom legacy sebagai akun utama (primary/fallback).

ALTER TABLE konfigurasi_pembayaran
  ADD COLUMN IF NOT EXISTS daftar_bank JSON NULL AFTER atas_nama,
  ADD COLUMN IF NOT EXISTS daftar_ewallet JSON NULL AFTER atas_nama_ewallet;

