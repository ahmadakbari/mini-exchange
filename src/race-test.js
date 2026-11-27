const pool = require('./db');

const version = process.argv[2] || 'naive';
const transfer =
    version === 'safe' ? require('./transfer') : require('./transfer-naive');

async function reset() {
    await pool.query('DELETE FROM ledger_entries');
    await pool.query('DELETE FROM transfers');
    await pool.query('UPDATE accounts SET balance = 1000 WHERE id = 1');
    await pool.query('UPDATE accounts SET balance = 500 WHERE id = 2');
}

async function main() {
    console.log(`Running with: ${version}`);
    await reset();

    // 10 انتقال را با هم شروع کن، بدون این‌که منتظر هم بمانند
    const tasks = [];
    for (let i = 0; i < 10; i++) {
        tasks.push(transfer(1, 2, '10'));
    }
    const results = await Promise.allSettled(tasks);

    const failed = results.filter((r) => r.status === 'rejected');
    console.log(`Transfers: ${results.length - failed.length} ok, ${failed.length} failed`);
    failed.forEach((f) => console.log('  error:', f.reason.message));

    const balances = await pool.query('SELECT id, balance FROM accounts ORDER BY id');
    const ledger = await pool.query(
        'SELECT account_id, SUM(amount) AS total FROM ledger_entries GROUP BY account_id ORDER BY account_id'
    );

    console.log('Balances (accounts table):');
    console.table(balances.rows);
    console.log('Ledger sums:');
    console.table(ledger.rows);

    await pool.end();
}

main().catch((err) => {
    console.error('Error:', err.message);
    process.exit(1);
});