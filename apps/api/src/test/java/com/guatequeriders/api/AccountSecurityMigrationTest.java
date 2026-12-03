package com.guatequeriders.api;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import java.sql.DriverManager;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named = "TEST_POSTGRES_URL", matches = ".+")
class AccountSecurityMigrationTest {
    @Test void upgradesExistingPostgresWithoutChangingAccountsAndIsRepeatable() throws Exception {
        String url = System.getenv("TEST_POSTGRES_URL");
        String username = System.getenv("TEST_POSTGRES_USER");
        String password = System.getenv("TEST_POSTGRES_PASSWORD");
        String schema = "account_test_" + UUID.randomUUID().toString().replace("-", "");
        Flyway.configure().dataSource(url, username, password).schemas(schema).defaultSchema(schema)
                .target("101").load().migrate();
        try (var connection = DriverManager.getConnection(url, username, password);
             var statement = connection.createStatement()) {
            connection.setSchema(schema);
            statement.executeUpdate("INSERT INTO users (username,email,password,role,created_at,member_number,membership_active,membership_version) "
                    + "VALUES ('legacy-admin','admin@example.test','preserved-hash','ADMIN',CURRENT_TIMESTAMP,'GR-0007',true,4),"
                    + "('legacy-user','user@example.test','other-hash','USER',CURRENT_TIMESTAMP,'GR-0008',true,2)");
            Flyway upgraded = Flyway.configure().dataSource(url, username, password).schemas(schema).defaultSchema(schema).load();
            assertEquals(1, upgraded.migrate().migrationsExecuted);
            assertEquals(0, upgraded.migrate().migrationsExecuted);
            upgraded.validate();
            try (var rows = statement.executeQuery("SELECT * FROM users ORDER BY id")) {
                assertTrue(rows.next());
                assertEquals("legacy-admin", rows.getString("username"));
                assertEquals("ADMIN", rows.getString("role"));
                assertEquals("preserved-hash", rows.getString("password"));
                assertEquals("GR-0007", rows.getString("member_number"));
                assertTrue(rows.getBoolean("membership_active"));
                assertEquals(4, rows.getLong("membership_version"));
                assertNull(rows.getObject("email_verified_at"));
                assertEquals(0, rows.getLong("session_version"));
                assertTrue(rows.next());
                assertEquals("USER", rows.getString("role"));
                assertEquals("GR-0008", rows.getString("member_number"));
                assertNull(rows.getObject("email_verified_at"));
                assertFalse(rows.next());
            }
        }
        // This schema lives only in the isolated CI PostgreSQL service, never in the VPS database.
    }
}
