package com.fintrack;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.io.PrintWriter;
import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;

@WebServlet("/api/transactions")
public class TransactionServlet extends HttpServlet {

    private static final long serialVersionUID = 1L;

    // ==========================================
    // COMMON JSON RESPONSE METHODS
    // ==========================================

    private void prepareResponse(HttpServletResponse response)
            throws IOException {

        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
    }

    private void sendMessage(
            HttpServletResponse response,
            int status,
            String message) throws IOException {

        prepareResponse(response);
        response.setStatus(status);

        try (PrintWriter out = response.getWriter()) {
            out.print("{\"message\":\"" + escapeJson(message) + "\"}");
        }
    }

    private void sendError(
            HttpServletResponse response,
            int status,
            String message) throws IOException {

        prepareResponse(response);
        response.setStatus(status);

        try (PrintWriter out = response.getWriter()) {
            out.print("{\"error\":\"" + escapeJson(message) + "\"}");
        }
    }

    private String escapeJson(String value) {

        if (value == null) {
            return "";
        }

        return value
                .replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "\\r")
                .replace("\t", "\\t");
    }

    // ==========================================
    // VALIDATE TRANSACTION DATA
    // ==========================================

    private boolean validateTransaction(
            HttpServletRequest request,
            HttpServletResponse response) throws IOException {

        String type = request.getParameter("type");
        String amount = request.getParameter("amount");
        String category = request.getParameter("category");
        String description = request.getParameter("description");
        String date = request.getParameter("date");

        if (type == null ||
                (!type.equalsIgnoreCase("Income")
                && !type.equalsIgnoreCase("Expense"))) {

            sendError(response, 400, "Invalid transaction type.");
            return false;
        }

        if (amount == null || amount.trim().isEmpty()) {
            sendError(response, 400, "Amount is required.");
            return false;
        }

        try {
            BigDecimal value = new BigDecimal(amount);

            if (value.compareTo(BigDecimal.ZERO) <= 0) {
                sendError(response, 400, "Amount must be greater than zero.");
                return false;
            }

        } catch (NumberFormatException e) {
            sendError(response, 400, "Invalid amount.");
            return false;
        }

        if (category == null || category.trim().isEmpty()) {
            sendError(response, 400, "Category is required.");
            return false;
        }

        if (description == null) {
            sendError(response, 400, "Description is required.");
            return false;
        }

        try {
            LocalDate.parse(date);
        } catch (Exception e) {
            sendError(response, 400, "Invalid transaction date.");
            return false;
        }

        return true;
    }

    // ==========================================
    // GET - DISPLAY ALL TRANSACTIONS
    // ==========================================

    @Override
    protected void doGet(
            HttpServletRequest request,
            HttpServletResponse response)
            throws ServletException, IOException {

        prepareResponse(response);

        String sql =
                "SELECT transaction_id, type, amount, category, " +
                "description, transaction_date " +
                "FROM transactions ORDER BY transaction_id DESC";

        try (Connection con = DBConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql);
             ResultSet rs = ps.executeQuery();
             PrintWriter out = response.getWriter()) {

            StringBuilder json = new StringBuilder("[");
            boolean first = true;

            while (rs.next()) {

                if (!first) {
                    json.append(",");
                }

                first = false;

                json.append("{")
                    .append("\"id\":").append(rs.getInt("transaction_id")).append(",")
                    .append("\"type\":\"").append(escapeJson(rs.getString("type"))).append("\",")
                    .append("\"amount\":").append(rs.getBigDecimal("amount")).append(",")
                    .append("\"category\":\"").append(escapeJson(rs.getString("category"))).append("\",")
                    .append("\"description\":\"").append(escapeJson(rs.getString("description"))).append("\",")
                    .append("\"date\":\"").append(rs.getDate("transaction_date")).append("\"")
                    .append("}");
            }

            json.append("]");
            out.print(json);

        } catch (SQLException e) {

            e.printStackTrace();
            sendError(response, 500, "Unable to load transactions.");
        }
    }

    // ==========================================
    // POST - ADD NEW TRANSACTION
    // ==========================================

    @Override
    protected void doPost(
            HttpServletRequest request,
            HttpServletResponse response)
            throws ServletException, IOException {

        request.setCharacterEncoding("UTF-8");

        if (!validateTransaction(request, response)) {
            return;
        }

        String sql =
                "INSERT INTO transactions " +
                "(type, amount, category, description, transaction_date) " +
                "VALUES (?, ?, ?, ?, ?)";

        try (Connection con = DBConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql)) {

            setTransaction(ps, request);

            int result = ps.executeUpdate();

            if (result > 0) {
                sendMessage(response, 201, "Transaction added successfully.");
            } else {
                sendError(response, 500, "Transaction could not be added.");
            }

        } catch (SQLException e) {

            e.printStackTrace();
            sendError(response, 500, "Database error while adding transaction.");
        }
    }

    // ==========================================
    // PUT - EDIT EXISTING TRANSACTION
    // ==========================================

    @Override
    protected void doPut(
            HttpServletRequest request,
            HttpServletResponse response)
            throws ServletException, IOException {

        request.setCharacterEncoding("UTF-8");
        prepareResponse(response);

        String id = request.getParameter("id");

        if (id == null || id.trim().isEmpty()) {
            sendError(response, 400, "Transaction ID is required.");
            return;
        }

        int transactionId;

        try {
            transactionId = Integer.parseInt(id);
        } catch (NumberFormatException e) {
            sendError(response, 400, "Invalid transaction ID.");
            return;
        }

        if (transactionId <= 0) {
            sendError(response, 400, "Invalid transaction ID.");
            return;
        }

        if (!validateTransaction(request, response)) {
            return;
        }

        String sql =
                "UPDATE transactions SET " +
                "type = ?, amount = ?, category = ?, " +
                "description = ?, transaction_date = ? " +
                "WHERE transaction_id = ?";

        try (Connection con = DBConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql)) {

            setTransaction(ps, request);
            ps.setInt(6, transactionId);

            int result = ps.executeUpdate();

            if (result > 0) {
                sendMessage(response, 200, "Transaction updated successfully.");
            } else {
                sendError(response, 404, "Transaction not found.");
            }

        } catch (SQLException e) {

            e.printStackTrace();
            sendError(response, 500, "Database error while updating transaction.");
        }
    }

    // ==========================================
    // DELETE - REMOVE TRANSACTION
    // ==========================================

      
@Override
protected void doDelete(
        HttpServletRequest request,
        HttpServletResponse response)
        throws ServletException, IOException {

    prepareResponse(response);

    // Accept ID from either ?id=7 or /api/transactions/7
    String id = request.getParameter("id");

    if (id == null || id.trim().isEmpty()) {
        String pathInfo = request.getPathInfo();

        if (pathInfo != null && pathInfo.length() > 1) {
            id = pathInfo.substring(1);
        }
    }

    if (id == null || id.trim().isEmpty()) {
        sendError(response, 400, "Transaction ID is required.");
        return;
    }

    int transactionId;

    try {
        transactionId = Integer.parseInt(id);
    } catch (NumberFormatException e) {
        sendError(response, 400, "Invalid transaction ID.");
        return;
    }

    if (transactionId <= 0) {
        sendError(response, 400, "Invalid transaction ID.");
        return;
    }

    String sql =
            "DELETE FROM transactions WHERE transaction_id = ?";

    try (Connection con = DBConnection.getConnection();
         PreparedStatement ps = con.prepareStatement(sql)) {

        ps.setInt(1, transactionId);

        int result = ps.executeUpdate();

        if (result > 0) {
            sendMessage(response, 200,
                    "Transaction deleted successfully.");
        } else {
            sendError(response, 404, "Transaction not found.");
        }

    } catch (SQLException e) {
        e.printStackTrace();
        sendError(response, 500,
                "Database error while deleting transaction.");
    }
}
  
        

    // ==========================================
    // SET TRANSACTION VALUES
    // ==========================================

    private void setTransaction(
            PreparedStatement ps,
            HttpServ@Override
letRequest request) throws SQLException {

        ps.setString(1, request.getParameter("type"));
        ps.setBigDecimal(2, new BigDecimal(request.getParameter("amount")));
        ps.setString(3, request.getParameter("category"));
        ps.setString(4, request.getParameter("description"));
        ps.setDate(5, java.sql.Date.valueOf(request.getParameter("date")));
    }
}