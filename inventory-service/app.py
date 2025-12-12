import os
import mysql.connector
from flask import Flask, jsonify, request
from mysql.connector import errorcode

app = Flask(__name__)


def get_conn():
    return mysql.connector.connect(
        host=os.environ.get("DB_HOST", "localhost"),
        port=int(os.environ.get("DB_PORT", "3306")),
        user=os.environ.get("DB_USER", "root"),
        password=os.environ.get("DB_PASSWORD", "rootpassword"),
        database=os.environ.get("DB_NAME", "marketplace"),
    )


def ensure_tables():
    try:
        conn = get_conn()
        cur = conn.cursor()
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS inventory (
                id INT AUTO_INCREMENT PRIMARY KEY,
                sku VARCHAR(255) UNIQUE NOT NULL,
                available INT NOT NULL DEFAULT 0,
                reserved INT NOT NULL DEFAULT 0
            )
            """
        )
        conn.commit()
        cur.close()
        conn.close()
    except mysql.connector.Error:
        # safe to ignore at startup; endpoint will surface errors
        pass


@app.route("/health")
def health():
    return jsonify({"status": "ok"})


@app.route("/inventory/<sku>")
def get_inventory(sku):
    try:
        conn = get_conn()
        cur = conn.cursor(dictionary=True)
        cur.execute("SELECT sku, available, reserved FROM inventory WHERE sku=%s", (sku,))
        row = cur.fetchone()
        cur.close()
        conn.close()
        if not row:
            return jsonify({"sku": sku, "available": 0, "reserved": 0}), 200
        return jsonify(row)
    except mysql.connector.Error as err:
        return jsonify({"error": str(err)}), 500


@app.route("/reserve", methods=["POST"])
def reserve():
    payload = request.get_json(force=True)
    sku = payload.get("sku")
    qty = int(payload.get("qty", 0))
    if not sku or qty <= 0:
        return jsonify({"error": "sku and qty required"}), 400
    try:
        conn = get_conn()
        conn.start_transaction()
        cur = conn.cursor(dictionary=True)
        cur.execute("SELECT available FROM inventory WHERE sku=%s FOR UPDATE", (sku,))
        row = cur.fetchone()
        if not row or row["available"] < qty:
            conn.rollback()
            cur.close()
            conn.close()
            return jsonify({"error": "insufficient inventory"}), 409
        cur.execute(
            "UPDATE inventory SET available = available - %s, reserved = reserved + %s WHERE sku=%s",
            (qty, qty, sku),
        )
        conn.commit()
        cur.close()
        conn.close()
        return jsonify({"status": "reserved", "sku": sku, "qty": qty}), 200
    except mysql.connector.Error as err:
        try:
            conn.rollback()
        except Exception:
            pass
        return jsonify({"error": str(err)}), 500


if __name__ == "__main__":
    ensure_tables()
    app.run(host="0.0.0.0", port=5000)

