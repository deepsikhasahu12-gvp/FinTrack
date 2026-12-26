
package com.fintrack;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

public class DBConnection {

    private static final String URL =
        "jdbc:mysql://localhost:3306/finance_management";

    private static final String USER =
        System.getenv("FINTRACK_DB_USER");

    private static final String PASSWORD =
        System.getenv("FINTRACK_DB_PASSWORD");

    public static Connection getConnection() {

        try {
            if (USER == null || PASSWORD == null) {
                throw new SQLException(
                    "Database environment variables are not configured."
                );
            }

            Class.forName("com.mysql.cj.jdbc.Driver");

            Connection connection = DriverManager.getConnection(
                URL, USER, PASSWORD
            );

            System.out.println("FinTrack database connected successfully!");

            return connection;

        } catch (ClassNotFoundException | SQLException e) {

            System.err.println("FinTrack database connection failed!");
            e.printStackTrace();

            return null;
        }
    }
}
