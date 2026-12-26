
package com.fintrack;

import java.sql.Connection;

public class DBTest {

    public static void main(String[] args) {

        System.out.println("Testing FinTrack database connection...");

        try (Connection connection = DBConnection.getConnection()) {

            if (connection != null && !connection.isClosed()) {
                System.out.println("SUCCESS: MySQL connection established!");
            } else {
                System.out.println("FAILED: Could not connect to MySQL.");
            }

        } catch (Exception e) {
            System.out.println("Database test failed.");
            e.printStackTrace();
        }
    }
}
