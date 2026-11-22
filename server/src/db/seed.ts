import { getDb } from './index';

// Fictional demo data only. Run explicitly with `npm run seed`; nothing seeds on startup.
const db = getDb();

const existing = db.prepare('SELECT COUNT(*) AS count FROM profile').get() as { count: number };
if (existing.count > 0) {
  console.log('Demo profile already present; nothing was added.');
} else {
  const insertProfile = db.prepare(
    'INSERT INTO profile (monthly_income, planned_savings) VALUES (?, ?)',
  );
  const insertExpense = db.prepare(
    'INSERT INTO expense (profile_id, category, amount, is_existing_emi) VALUES (?, ?, ?, ?)',
  );

  const transaction = db.transaction(() => {
    const result = insertProfile.run(45000, 5000);
    const profileId = Number(result.lastInsertRowid);
    insertExpense.run(profileId, 'rent', 15000, 0);
    insertExpense.run(profileId, 'groceries', 8000, 0);
    insertExpense.run(profileId, 'existing loan EMI', 4000, 1);
  });

  transaction();
  console.log('Added one fictional demo profile (id 1) and 3 expenses.');
}

db.close();
