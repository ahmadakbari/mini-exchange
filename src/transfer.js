const pool = require('./db');

async function transfer(fromId, toId, amount) {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // قفل کردن هر دو حساب
        await client.query('SELECT id FROM accounts WHERE id = $1 FOR UPDATE', [fromId]);
        await client.query('SELECT id FROM accounts WHERE id = $1 FOR UPDATE', [toId]);

        // برداشت: فقط اگر موجودی کافی باشد
        const debit = await client.query(
            'UPDATE accounts SET balance = balance - $1 WHERE id = $2 AND balance >= $1',
            [amount, fromId]
        );
        if (debit.rowCount === 0) {
            throw new Error('Insufficient balance');
        }

        // واریز
        await client.query(
            'UPDATE accounts SET balance = balance + $1 WHERE id = $2',
            [amount, toId]
        );

        const t = await client.query(
            'INSERT INTO transfers (from_account_id, to_account_id, amount) VALUES ($1, $2, $3) RETURNING id',
            [fromId, toId, amount]
        );
        const transferId = t.rows[0].id;

        await client.query(
            `INSERT INTO ledger_entries (transfer_id, account_id, amount)
       VALUES ($1, $2, -($4::numeric)), ($1, $3, $4::numeric)`,
            [transferId, fromId, toId, amount]
        );

        await client.query('COMMIT');
        return transferId;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

module.exports = transfer;