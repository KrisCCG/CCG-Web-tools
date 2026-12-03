<?php
/**
 * Shop v3 — where orders and uploaded files live (3 Dec 2026).
 *
 * This shop runs as a test in /shop-v3/ next to the live shop in /shop/. Kris wants its orders in the
 * Dashboard and its files in the same place as the live shop, so it uses the live shop's order folder:
 *     <site>/shop/api/orders/      (orders, invoice counters, uploaded artwork, temp uploads, logs)
 * The Dashboard (calculator-v2) reads /shop/api/api-dashboard.php, which lists that folder.
 *
 * If that folder does not exist (local copy, or a server without /shop/), this shop falls back to its own
 * api/orders/. When this folder itself becomes /shop/ at go-live, both paths are the same folder.
 *
 * Every script in api/ takes the folder from the constant CCG_ORDERS_DIR (always ends with a slash).
 */
if (!defined('CCG_ORDERS_DIR')) {
    $ccgOwn  = dirname(__DIR__) . '/orders/';                // <this shop>/api/orders/
    $ccgLive = dirname(__DIR__, 3) . '/shop/api/orders/';    // <site>/shop/api/orders/
    define('CCG_ORDERS_DIR', is_dir($ccgLive) ? $ccgLive : $ccgOwn);
    unset($ccgOwn, $ccgLive);
}
