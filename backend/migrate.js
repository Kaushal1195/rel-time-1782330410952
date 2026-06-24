const { Client } = require('pg');
const fs = require('fs').promises;
const path = require('path');

// Use DATABASE_URL from environment variables
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
    console.error('DATABASE_URL environment variable is not set.');
    process.exit(1);
}

// Path to schema.sql relative to the project root
// Assuming backend/ is a subdirectory of the project root
const schemaFilePath = path.join(__dirname, '..', 'database', 'schema.sql');

async function migrate() {
    const client = new Client({
        connectionString: connectionString,
    });

    try {
        await client.connect();
        console.log('Connected to PostgreSQL database.');

        const schemaSql = await fs.readFile(schemaFilePath, 'utf8');
        console.log(`Executing schema from ${schemaFilePath}...`);

        // Execute the SQL schema
        await client.query(schemaSql);
        console.log('Database schema applied successfully!');

    } catch (err) {
        console.error('Error applying database schema:', err);
        process.exit(1); // Exit with a non-zero code to indicate failure
    } finally {
        await client.end();
        console.log('Disconnected from PostgreSQL database.');
    }
}

// Execute the migration
migrate();
