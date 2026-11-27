const pool = require('./db');

async function transferNaive(fromId, toId, amount) {
    // 1. موجودی هر دو حساب را بخوان
    const from = await pool.query('SELECT balance FROM accounts WHERE id = $1', [fromId]);
    const to = await pool.query('SELECT balance FROM accounts WHERE id = $1', [toId]);

    const fromBalance = Number(from.rows[0].balance);
    const toBalance = Number(to.rows[0].balance);
    const value = Number(amount);

    // 2. چک کن پول کافی هست
    if (fromBalance < value) {
        throw new Error('Insufficient balance');
    }

    // 3. موجودی جدید را در JS حساب کن و بنویس
    await pool.query('UPDATE accounts SET balance = $1 WHERE id = $2', [fromBalance - value, fromId]);
    await pool.query('UPDATE accounts SET balance = $1 WHERE id = $2', [toBalance + value, toId]);

    // 4. انتقال و ledger را ثبت کن
    const t = await pool.query(
        'INSERT INTO transfers (from_account_id, to_account_id, amount) VALUES ($1, $2, $3) RETURNING id',
        [fromId, toId, amount]
    );
    const transferId = t.rows[0].id;

    await pool.query(
        `INSERT INTO ledger_entries (transfer_id, account_id, amount)
     VALUES ($1, $2, -($4::numeric)), ($1, $3, $4::numeric)`,
        [transferId, fromId, toId, amount]
    );

    return transferId;
}

module.exports = transferNaive;