<?php
/**
 * Admin page shell. The React app (assets/js/admin.js) mounts into #simco-app
 * using the `simcoAdmin` config localized in Simco_Admin::enqueue_assets().
 */

if (!defined('ABSPATH')) {
    exit;
}
?>
<div class="wrap sc-wrap">
    <div id="simco-app" class="sc">
        <div class="sc-boot">
            <span class="sc-boot-spinner"></span>
            <?php esc_html_e('Loading Simple Commenter', 'simple-commenter'); ?>
        </div>
    </div>
</div>
