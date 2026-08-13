<?php
/**
 * SimpleCommenter Admin Controller
 *
 * Handles the WordPress admin interface for SimpleCommenter
 */

if (!defined('ABSPATH')) {
    exit;
}

class Simco_Admin {

    /**
     * API client instance
     */
    private $api;

    /**
     * Settings manager instance
     */
    private $settings;

    /**
     * Constructor
     *
     * @param Simco_API $api API client
     * @param Simco_Settings $settings Settings manager
     */
    public function __construct($api, $settings) {
        $this->api = $api;
        $this->settings = $settings;
    }

    /**
     * Initialize admin
     */
    public function init() {
        add_action('admin_menu', array($this, 'add_menu'));
        add_action('admin_enqueue_scripts', array($this, 'enqueue_assets'));

        // AJAX handlers
        add_action('wp_ajax_simco_connect', array($this, 'ajax_connect'));
        add_action('wp_ajax_simco_register', array($this, 'ajax_register'));
        add_action('wp_ajax_simco_get_domains', array($this, 'ajax_get_domains'));
        add_action('wp_ajax_simco_select_domain', array($this, 'ajax_select_domain'));
        add_action('wp_ajax_simco_add_domain', array($this, 'ajax_add_domain'));
        add_action('wp_ajax_simco_save_settings', array($this, 'ajax_save_settings'));
        add_action('wp_ajax_simco_disconnect', array($this, 'ajax_disconnect'));
        add_action('wp_ajax_simco_refresh_account', array($this, 'ajax_refresh_account'));
        add_action('wp_ajax_simco_get_login_link', array($this, 'ajax_get_login_link'));
        add_action('wp_ajax_simco_save_google_auth', array($this, 'ajax_save_google_auth'));
        add_action('wp_ajax_simco_save_access_mode', array($this, 'ajax_save_access_mode'));
        add_action('wp_ajax_simco_save_roles', array($this, 'ajax_save_roles'));
        add_action('wp_ajax_simco_get_members', array($this, 'ajax_get_members'));
        add_action('wp_ajax_simco_add_member', array($this, 'ajax_add_member'));
        add_action('wp_ajax_simco_remove_member', array($this, 'ajax_remove_member'));
        add_action('wp_ajax_simco_get_clients', array($this, 'ajax_get_clients'));
        add_action('wp_ajax_simco_add_client', array($this, 'ajax_add_client'));
        add_action('wp_ajax_simco_save_sync_settings', array($this, 'ajax_save_sync_settings'));
        add_action('wp_ajax_simco_complete_onboarding', array($this, 'ajax_complete_onboarding'));
        add_action('wp_ajax_simco_save_admin_roles', array($this, 'ajax_save_admin_roles'));
        add_action('wp_ajax_simco_send_login_code', array($this, 'ajax_send_login_code'));
        add_action('wp_ajax_simco_verify_login_code', array($this, 'ajax_verify_login_code'));
        add_action('wp_ajax_simco_send_register_code', array($this, 'ajax_send_register_code'));
        add_action('wp_ajax_simco_verify_register_code', array($this, 'ajax_verify_register_code'));
        add_action('wp_ajax_simco_get_comments', array($this, 'ajax_get_comments'));
        add_action('wp_ajax_simco_update_comment', array($this, 'ajax_update_comment'));
        add_action('wp_ajax_simco_add_reply', array($this, 'ajax_add_reply'));
        add_action('wp_ajax_simco_mark_comments_seen', array($this, 'ajax_mark_comments_seen'));
        add_action('wp_ajax_simco_sync_all_users', array($this, 'ajax_sync_all_users'));
        add_action('wp_ajax_simco_get_upgrade_link', array($this, 'ajax_get_upgrade_link'));
        add_action('wp_ajax_simco_sync_current_user', array($this, 'ajax_sync_current_user'));
        add_action('wp_ajax_simco_start_owner_verify', array($this, 'ajax_start_owner_verify'));
        add_action('wp_ajax_simco_check_owner_verify', array($this, 'ajax_check_owner_verify'));
    }

    /**
     * Add admin menu
     */
    public function add_menu() {
        // Custom SVG icon (SimpleCommenter mono logo - uses currentColor for WordPress menu theming)
        $icon_svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 82 72" fill="currentColor"><path d="M70.3,2.6c-19.2-2.8-39.4-2.8-58.6,0C5.3,3.5.5,9.2.5,16v25.2c0,6.8,4.7,12.4,11.3,13.4,4.1.6,8.4,1,12.7,1.4.3,0,.6,0,.9,0v12.7c0,1.1.7,2.1,1.7,2.5.3.1.7.2,1.1.2.7,0,1.4-.3,1.9-.8l12.4-12.4c.6-.6,1.3-1,1.9-1.3.9-.3,1.6-.5,2.3-.5,7.6-.2,15.6-.9,23.6-2,6.4-.9,11.3-6.7,11.3-13.4V16c0-6.8-4.8-12.5-11.2-13.4ZM76,18.9c-1.5-2.8-4.3-5-7.8-5.4-7.7-1.1-15.5-1.6-23.4-1.6s-15.8.5-23.5,1.6c-5.3.7-9,5.1-9,10.1v18.9c0,2.7,1.1,5.2,2.9,7-.9-.1-1.8-.2-2.6-.3-3.8-.6-6.6-3.9-6.6-8V16c0-4,2.8-7.5,6.5-8,9.3-1.4,18.9-2.1,28.5-2.1s19.2.7,28.5,2.1c3.7.5,6.5,3.9,6.5,8v2.9Z"/></svg>';
        $icon_base64 = 'data:image/svg+xml;base64,' . base64_encode($icon_svg);

        // Get new comments count for badge
        $badge_count = $this->get_new_comments_count();
        $menu_title = __('Commenter', 'simple-commenter');
        if ($badge_count > 0) {
            $menu_title .= ' <span class="awaiting-mod">' . $badge_count . '</span>';
        }

        add_menu_page(
            __('Simple Commenter', 'simple-commenter'),
            $menu_title,
            'read',  // Allow all logged-in users to see the menu
            'simple-commenter',
            array($this, 'render_page'),
            $icon_base64,
            80
        );
    }

    /**
     * Get count of new comments since last seen
     *
     * @return int New comments count
     */
    private function get_new_comments_count() {
        // Only check if connected and has project
        if (!$this->settings->is_connected() || empty($this->settings->get_project_id())) {
            return 0;
        }

        // Use transient to cache the count (check every 5 minutes)
        $cache_key = 'simco_new_comments_count';
        $cached = get_transient($cache_key);

        if ($cached !== false) {
            return (int) $cached;
        }

        // Fetch current todo count from API
        $domain_id = $this->settings->get_domain_id();
        $result = $this->api->get_comments($domain_id, 'todo', 1, 0);

        if (isset($result['error'])) {
            return 0;
        }

        $current_todo_count = isset($result['statusCounts']['todo']) ? (int) $result['statusCounts']['todo'] : 0;
        $last_seen_count = $this->settings->get_last_seen_todo_count();

        // Calculate new comments (difference between current and last seen)
        $new_count = max(0, $current_todo_count - $last_seen_count);

        // Cache for 5 minutes
        set_transient($cache_key, $new_count, 5 * MINUTE_IN_SECONDS);

        return $new_count;
    }

    /**
     * Enqueue admin assets
     */
    public function enqueue_assets($hook) {
        if ($hook !== 'toplevel_page_simple-commenter') {
            return;
        }

        wp_enqueue_style(
            'simco-admin',
            SIMCO_PLUGIN_URL . 'assets/css/admin.css',
            array(),
            SIMCO_VERSION
        );

        wp_enqueue_script(
            'simco-admin',
            SIMCO_PLUGIN_URL . 'assets/js/admin.js',
            array('jquery'),
            SIMCO_VERSION,
            true
        );

        // Get current admin page URL for Google OAuth callback
        $current_page_url = admin_url('admin.php?page=simple-commenter');

        // Get domain settings for JS
        $domain_settings = $this->settings->get_domain_settings();
        $project_domain = isset($domain_settings['domain']) ? $domain_settings['domain'] : '';

        // Get WordPress users for matching with SC members/clients
        $wp_users = $this->get_wordpress_users();

        $account_info = $this->settings->get_account_info();

        wp_localize_script('simco-admin', 'simcoAdmin', array(
            'ajaxUrl' => admin_url('admin-ajax.php'),
            'nonce' => wp_create_nonce('simco_admin_nonce'),
            'siteUrl' => get_site_url(),
            'siteName' => get_bloginfo('name'),
            'projectDomain' => $project_domain,
            'googleAuthUrl' => $this->api->get_google_auth_url($current_page_url, 'login'),
            'googleRegisterUrl' => $this->api->get_google_auth_url($current_page_url, 'register'),
            'wpUsers' => $wp_users,
            'tier' => strtolower(isset($account_info['tier']) ? $account_info['tier'] : 'pro'),
        ));
    }

    /**
     * Get WordPress users for matching with SC members/clients
     *
     * @return array Array of user emails and their roles
     */
    private function get_wordpress_users() {
        $users = get_users(array(
            'fields' => array('ID', 'user_email', 'display_name'),
        ));

        $wp_users = array();
        foreach ($users as $user) {
            $user_obj = get_userdata($user->ID);
            $wp_users[] = array(
                'email' => strtolower($user->user_email),
                'name' => $user->display_name,
                'role' => !empty($user_obj->roles) ? $user_obj->roles[0] : 'subscriber',
            );
        }

        return $wp_users;
    }

    /**
     * Render admin page
     */
    public function render_page() {
        $connected = $this->settings->is_connected();
        $account = $this->settings->get_account_info();
        $trial = $this->settings->get_trial_info();
        $project_id = $this->settings->get_project_id();
        $domain_id = $this->settings->get_domain_id();
        $domain_settings = $this->settings->get_domain_settings();
        $enabled_roles = $this->settings->get_enabled_roles();
        $wp_users_only = $this->settings->get_wp_users_only();
        $auto_sync_clients = $this->settings->get_auto_sync_clients();
        $admin_roles = $this->settings->get_admin_roles();
        $can_manage = $this->settings->current_user_can_manage();

        // Get current WordPress user info
        $wp_user = wp_get_current_user();
        $wp_user_email = $wp_user->user_email;
        $wp_user_name = $wp_user->display_name;
        $wp_user_role = !empty($wp_user->roles) ? $wp_user->roles[0] : 'subscriber';
        $wp_user_is_admin = current_user_can('administrator');

        // Check if current user is synced to SimpleCommenter
        $wp_user_is_synced = (bool) get_transient('simco_synced_user_' . $wp_user->ID);

        // Show post-registration onboarding wizard (armed only when an account
        // was created from this plugin; never for existing/connected installs)
        $show_onboarding = $connected && $can_manage && !empty($project_id)
            && $this->settings->is_onboarding_pending();

        include SIMCO_PLUGIN_DIR . 'templates/admin-page.php';
    }

    /**
     * Verify AJAX request - basic authentication for all logged-in users
     */
    private function verify_ajax_read() {
        if (!check_ajax_referer('simco_admin_nonce', 'nonce', false)) {
            wp_send_json_error(array('message' => 'Invalid security token'));
            exit;
        }

        if (!is_user_logged_in()) {
            wp_send_json_error(array('message' => 'You must be logged in'));
            exit;
        }
    }

    /**
     * Verify AJAX request - requires management permission for admin actions
     * Uses the sc_admin_roles setting configured in Management Permissions
     */
    private function verify_ajax_admin() {
        $this->verify_ajax_read();

        if (!$this->settings->current_user_can_manage()) {
            wp_send_json_error(array('message' => 'Permission denied. You need management permissions.'));
            exit;
        }
    }

    /**
     * Verify AJAX request (legacy - uses admin verification)
     */
    private function verify_ajax() {
        $this->verify_ajax_admin();
    }

    /**
     * AJAX: Connect existing account
     */
    public function ajax_connect() {
        $this->verify_ajax();

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $email = isset( $_POST['email'] ) ? sanitize_email( wp_unslash( $_POST['email'] ) ) : '';
        // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Password must not be sanitized
        $password = isset( $_POST['password'] ) ? wp_unslash( $_POST['password'] ) : '';

        if (empty($email) || empty($password)) {
            wp_send_json_error(array('message' => 'Email and password are required'));
        }

        $result = $this->api->connect($email, $password);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        // Save connection
        $this->settings->save_connection($result['token'], $result['account']);

        wp_send_json_success(array(
            'account' => $result['account'],
            'domains' => isset($result['domains']) ? $result['domains'] : array(),
        ));
    }

    /**
     * AJAX: Register new account
     */
    public function ajax_register() {
        $this->verify_ajax();

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $email = isset( $_POST['email'] ) ? sanitize_email( wp_unslash( $_POST['email'] ) ) : '';
        // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Password must not be sanitized
        $password = isset( $_POST['password'] ) ? wp_unslash( $_POST['password'] ) : '';
        $company = isset( $_POST['company'] ) ? sanitize_text_field( wp_unslash( $_POST['company'] ) ) : '';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($email) || empty($password) || empty($company)) {
            wp_send_json_error(array('message' => 'All fields are required'));
        }

        $result = $this->api->register($email, $password, $company, get_site_url());

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        // Save connection
        $this->settings->save_connection($result['token'], $result['account']);

        // If domain was auto-created, save it
        if (isset($result['domain']) && $result['domain']) {
            $domain = $result['domain'];
            $this->settings->save_domain($domain['id'], $domain['projectId'], array(
                'projectName' => $domain['projectName'],
                'domain' => $domain['domain'],
                'publicKey' => isset($domain['publicKey']) ? $domain['publicKey'] : '',
                'active' => true,
            ));
        }

        // New account: show the setup wizard on next page load
        $this->settings->arm_onboarding();

        wp_send_json_success(array(
            'account' => $result['account'],
            'domain' => isset($result['domain']) ? $result['domain'] : null,
        ));
    }

    /**
     * AJAX: Get domains list
     */
    public function ajax_get_domains() {
        $this->verify_ajax();

        $result = $this->api->get_domains();

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success(array(
            'domains' => isset($result['domains']) ? $result['domains'] : array(),
        ));
    }

    /**
     * AJAX: Select domain
     */
    public function ajax_select_domain() {
        $this->verify_ajax();

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $domain_id = isset( $_POST['domainId'] ) ? sanitize_text_field( wp_unslash( $_POST['domainId'] ) ) : '';
        $project_id = isset( $_POST['projectId'] ) ? sanitize_text_field( wp_unslash( $_POST['projectId'] ) ) : '';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        // If both are empty, clear the domain selection (used by "Change Project")
        if (empty($domain_id) && empty($project_id)) {
            $this->settings->clear_domain();
            wp_send_json_success(array('cleared' => true));
            return;
        }

        if (empty($domain_id) || empty($project_id)) {
            wp_send_json_error(array('message' => 'Domain ID and Project ID are required'));
        }

        // Fetch domain settings
        $settings = $this->api->get_domain_settings($domain_id);

        if (isset($settings['error'])) {
            wp_send_json_error(array('message' => $settings['error']));
        }

        // Save domain selection
        $this->settings->save_domain($domain_id, $project_id, $settings);

        wp_send_json_success(array('settings' => $settings));
    }

    /**
     * AJAX: Add new domain
     */
    public function ajax_add_domain() {
        $this->verify_ajax();

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $project_name = isset( $_POST['projectName'] ) ? sanitize_text_field( wp_unslash( $_POST['projectName'] ) ) : '';
        $domain = isset( $_POST['domain'] ) ? esc_url_raw( wp_unslash( $_POST['domain'] ) ) : '';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($project_name)) {
            wp_send_json_error(array('message' => 'Project name is required'));
        }

        $result = $this->api->add_domain($project_name, $domain);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Save settings
     */
    public function ajax_save_settings() {
        $this->verify_ajax();

        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No domain selected'));
        }

        // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Nonce verified in verify_ajax(), JSON decoded below
        $settings_json = isset( $_POST['settings'] ) ? wp_unslash( $_POST['settings'] ) : '{}';
        $settings = json_decode( $settings_json, true );

        if (json_last_error() !== JSON_ERROR_NONE) {
            wp_send_json_error(array('message' => 'Invalid settings format'));
        }

        // Sanitize settings data
        $settings = $this->sanitize_settings_array($settings);

        $result = $this->api->update_domain_settings($domain_id, $settings);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        // Update local settings cache
        if (isset($result['settings'])) {
            $this->settings->save_domain(
                $domain_id,
                $this->settings->get_project_id(),
                $result['settings']
            );
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Disconnect
     */
    public function ajax_disconnect() {
        $this->verify_ajax();

        // Check if user has permission to manage
        if (!$this->settings->current_user_can_manage()) {
            wp_send_json_error(array('message' => 'You do not have permission to disconnect Simple Commenter.'));
            return;
        }

        $this->api->disconnect();
        $this->settings->clear_all();

        wp_send_json_success();
    }

    /**
     * AJAX: Refresh account info and domain settings
     */
    public function ajax_refresh_account() {
        $this->verify_ajax();

        $result = $this->api->get_account_info();

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        update_option('simco_account_info', $result);

        // Also refresh domain settings from API to stay in sync with dashboard changes
        $settings_changed = false;
        $domain_id = $this->settings->get_domain_id();
        if (!empty($domain_id)) {
            $fresh_settings = $this->api->get_domain_settings($domain_id);
            if (!isset($fresh_settings['error'])) {
                $old_settings = $this->settings->get_domain_settings();
                // phpcs:ignore WordPress.PHP.StrictComparisons.LooseComparison -- Intentional loose comparison for settings arrays
                if ($old_settings != $fresh_settings) {
                    $this->settings->save_domain(
                        $domain_id,
                        $this->settings->get_project_id(),
                        $fresh_settings
                    );
                    $settings_changed = true;
                }
            }
        }

        $response = $result;
        $response['settingsChanged'] = $settings_changed;

        wp_send_json_success($response);
    }

    /**
     * AJAX: Get login link for dashboard auto-login
     *
     * Role mapping:
     * - WordPress Administrator -> SimpleCommenter member (role: "user")
     * - WordPress user with SC management permission -> SimpleCommenter member (role: "team")
     * - Everyone else -> SimpleCommenter client
     */
    public function ajax_get_login_link() {
        $this->verify_ajax_read();  // All logged-in users can get a login link (members and clients)

        $current_user = wp_get_current_user();
        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No project selected'));
            return;
        }

        // Get user's primary role
        $wp_role = !empty($current_user->roles) ? $current_user->roles[0] : 'subscriber';

        // Check if user is WP administrator
        $is_wp_admin = current_user_can('administrator');

        // Check if user has SC management permission (based on admin_roles setting)
        $has_manage_permission = $this->settings->current_user_can_manage();

        // Optional dashboard destination after magic login (whitelisted paths only)
        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax_read()
        $redirect = isset( $_POST['redirect'] ) ? sanitize_text_field( wp_unslash( $_POST['redirect'] ) ) : '';
        if (!in_array($redirect, array('/app/members'), true)) {
            $redirect = null;
        }

        // Use the new wp-login endpoint with proper role mapping
        $result = $this->api->get_wp_login_link(
            $current_user->user_email,
            $current_user->display_name,
            $wp_role,
            $is_wp_admin,
            $has_manage_permission,
            $domain_id,
            $redirect,
            $current_user->ID
        );

        if (isset($result['error'])) {
            // Provide user-friendly error messages
            $message = $result['error'];
            if (isset($result['code']) && $result['code'] === 'MEMBER_LIMIT_REACHED') {
                $message = 'Team member limit reached. Please ask the account owner to upgrade or remove an existing member.';
            }
            wp_send_json_error(array('message' => $message));
            return;
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Start the owner-verification consent flow.
     * Returns a verifyUrl that should be opened in a new tab on the SC site.
     */
    public function ajax_start_owner_verify() {
        $this->verify_ajax_admin();

        $current_user = wp_get_current_user();
        $return_url = admin_url('admin.php?page=simple-commenter');

        $result = $this->api->start_owner_verify($current_user->ID, $return_url);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
            return;
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Poll for completion of the owner-verification flow.
     * On confirmation, stores per-WP-user meta so future "Open Dashboard" clicks
     * receive an owner token.
     */
    public function ajax_check_owner_verify() {
        $this->verify_ajax_admin();

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax_admin()
        $code = isset($_POST['code']) ? sanitize_text_field(wp_unslash($_POST['code'])) : '';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($code)) {
            wp_send_json_error(array('message' => 'Verification code is required'));
            return;
        }

        $result = $this->api->check_owner_verify($code);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
            return;
        }

        $confirmed = !empty($result['confirmed']);
        $current_user_id = get_current_user_id();
        $returned_wp_user_id = isset($result['wpUserId']) ? intval($result['wpUserId']) : 0;

        if ($confirmed && $returned_wp_user_id === intval($current_user_id)) {
            update_user_meta($current_user_id, 'simco_owner_verified', 1);
            update_user_meta($current_user_id, 'simco_owner_verified_at', time());
        }

        wp_send_json_success(array(
            'confirmed' => $confirmed,
        ));
    }

    /**
     * AJAX: Save Google authentication result
     */
    public function ajax_save_google_auth() {
        $this->verify_ajax();

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $token = isset( $_POST['token'] ) ? sanitize_text_field( wp_unslash( $_POST['token'] ) ) : '';
        // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- JSON decoded below
        $account_json = isset( $_POST['account'] ) ? wp_unslash( $_POST['account'] ) : '';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($token)) {
            wp_send_json_error(array('message' => 'Token is required'));
        }

        $account = json_decode($account_json, true);

        if (json_last_error() !== JSON_ERROR_NONE || !$account) {
            wp_send_json_error(array('message' => 'Invalid account data'));
        }

        // Sanitize account data
        $account = $this->sanitize_account_data($account);

        // Save connection
        $this->settings->save_connection($token, $account);

        // If domain was included, save it
        if (isset($account['domain']) && $account['domain']) {
            $domain = $account['domain'];
            $this->settings->save_domain($domain['id'], $domain['projectId'], array(
                'projectName' => isset($domain['projectName']) ? $domain['projectName'] : '',
                'domain' => isset($domain['domain']) ? $domain['domain'] : '',
                'publicKey' => isset($domain['publicKey']) ? $domain['publicKey'] : '',
                'active' => true,
            ));
        }

        wp_send_json_success(array('account' => $account));
    }

    /**
     * AJAX: Save enabled WordPress roles
     */
    public function ajax_save_roles() {
        $this->verify_ajax();

        // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Nonce verified in verify_ajax(), JSON decoded below
        $roles_json = isset( $_POST['roles'] ) ? wp_unslash( $_POST['roles'] ) : '[]';
        $roles = json_decode( $roles_json, true );

        if (json_last_error() !== JSON_ERROR_NONE) {
            wp_send_json_error(array('message' => 'Invalid roles format'));
        }

        // Sanitize role names
        $sanitized_roles = array();
        foreach ($roles as $role) {
            $sanitized_roles[] = sanitize_text_field($role);
        }

        $this->settings->save_enabled_roles($sanitized_roles);

        wp_send_json_success(array('roles' => $sanitized_roles));
    }

    /**
     * AJAX: Save access mode (public / wp_users / sc_login)
     */
    public function ajax_save_access_mode() {
        $this->verify_ajax();

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $mode = isset( $_POST['accessMode'] ) ? sanitize_text_field( wp_unslash( $_POST['accessMode'] ) ) : 'public';

        $valid_modes = array( 'public', 'wp_users', 'sc_login' );
        if ( ! in_array( $mode, $valid_modes, true ) ) {
            wp_send_json_error( array( 'message' => 'Invalid access mode' ) );
        }

        // Set wpUsersOnly (WordPress-local setting)
        $this->settings->save_wp_users_only( $mode === 'wp_users' );

        // Set tokenAccess on the SC API (only true for sc_login mode)
        $domain_id = $this->settings->get_domain_id();
        if ( ! empty( $domain_id ) ) {
            $result = $this->api->update_domain_settings( $domain_id, array(
                'tokenAccess' => $mode === 'sc_login',
            ) );

            if ( ! isset( $result['error'] ) && isset( $result['settings'] ) ) {
                $this->settings->save_domain(
                    $domain_id,
                    $this->settings->get_project_id(),
                    $result['settings']
                );
            }
        }

        wp_send_json_success( array( 'mode' => $mode ) );
    }

    /**
     * AJAX: Get team members
     */
    public function ajax_get_members() {
        $this->verify_ajax();

        $result = $this->api->get_members();

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Add team member
     */
    public function ajax_add_member() {
        $this->verify_ajax();

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $email = isset( $_POST['email'] ) ? sanitize_email( wp_unslash( $_POST['email'] ) ) : '';
        $name = isset( $_POST['name'] ) ? sanitize_text_field( wp_unslash( $_POST['name'] ) ) : '';
        $role = isset( $_POST['role'] ) ? sanitize_text_field( wp_unslash( $_POST['role'] ) ) : 'team';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($email)) {
            wp_send_json_error(array('message' => 'Email is required'));
        }

        $result = $this->api->add_member($email, $name, $role);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Remove team member
     */
    public function ajax_remove_member() {
        $this->verify_ajax();

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $member_id = isset( $_POST['memberId'] ) ? sanitize_text_field( wp_unslash( $_POST['memberId'] ) ) : '';

        if (empty($member_id)) {
            wp_send_json_error(array('message' => 'Member ID is required'));
        }

        $result = $this->api->remove_member($member_id);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Get clients for current domain
     */
    public function ajax_get_clients() {
        $this->verify_ajax();

        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No project selected'));
            return;
        }

        $result = $this->api->get_clients($domain_id);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Add client to current domain
     */
    public function ajax_add_client() {
        $this->verify_ajax();

        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No project selected'));
            return;
        }

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $email = isset( $_POST['email'] ) ? sanitize_email( wp_unslash( $_POST['email'] ) ) : '';
        $name = isset( $_POST['name'] ) ? sanitize_text_field( wp_unslash( $_POST['name'] ) ) : '';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($email)) {
            wp_send_json_error(array('message' => 'Email is required'));
            return;
        }

        $result = $this->api->sync_client($domain_id, $email, $name, true);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Save sync settings (auto-sync clients)
     */
    public function ajax_save_sync_settings() {
        $this->verify_ajax();

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $auto_sync = isset( $_POST['autoSync'] ) && 'true' === $_POST['autoSync'];

        $this->settings->save_auto_sync_clients($auto_sync);

        wp_send_json_success(array('autoSync' => $auto_sync));
    }

    /**
     * AJAX: Mark the post-registration onboarding wizard as finished
     */
    public function ajax_complete_onboarding() {
        $this->verify_ajax();

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $skipped = isset( $_POST['skipped'] ) && 'true' === $_POST['skipped'];

        $this->settings->complete_onboarding($skipped);

        wp_send_json_success();
    }

    /**
     * AJAX: Save admin roles (who can manage/disconnect)
     */
    public function ajax_save_admin_roles() {
        $this->verify_ajax();

        // Only administrators can change admin roles
        if (!current_user_can('administrator')) {
            wp_send_json_error(array('message' => 'Only administrators can change management roles.'));
            return;
        }

        // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Nonce verified in verify_ajax(), JSON decoded below
        $roles_json = isset( $_POST['roles'] ) ? wp_unslash( $_POST['roles'] ) : '[]';
        $roles = json_decode( $roles_json, true );

        if (json_last_error() !== JSON_ERROR_NONE) {
            wp_send_json_error(array('message' => 'Invalid roles format'));
            return;
        }

        // Sanitize role names
        $sanitized_roles = array();
        foreach ($roles as $role) {
            $sanitized_roles[] = sanitize_text_field($role);
        }

        $this->settings->save_admin_roles($sanitized_roles);

        wp_send_json_success(array('roles' => $sanitized_roles));
    }

    /**
     * AJAX: Send login code to email
     */
    public function ajax_send_login_code() {
        $this->verify_ajax();

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $email = isset( $_POST['email'] ) ? sanitize_email( wp_unslash( $_POST['email'] ) ) : '';

        if (empty($email)) {
            wp_send_json_error(array('message' => 'Email is required'));
        }

        $result = $this->api->send_login_code($email);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Verify login code
     */
    public function ajax_verify_login_code() {
        $this->verify_ajax();

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $email = isset( $_POST['email'] ) ? sanitize_email( wp_unslash( $_POST['email'] ) ) : '';
        $code = isset( $_POST['code'] ) ? sanitize_text_field( wp_unslash( $_POST['code'] ) ) : '';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($email) || empty($code)) {
            wp_send_json_error(array('message' => 'Email and code are required'));
        }

        $result = $this->api->verify_login_code($email, $code);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        // Save connection
        $this->settings->save_connection($result['token'], $result['account']);

        wp_send_json_success(array(
            'account' => $result['account'],
            'domains' => isset($result['domains']) ? $result['domains'] : array(),
        ));
    }

    /**
     * AJAX: Send registration code to email
     */
    public function ajax_send_register_code() {
        $this->verify_ajax();

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $email = isset( $_POST['email'] ) ? sanitize_email( wp_unslash( $_POST['email'] ) ) : '';

        if (empty($email)) {
            wp_send_json_error(array('message' => 'Email is required'));
        }

        $result = $this->api->send_register_code($email);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Verify registration code and create account
     */
    public function ajax_verify_register_code() {
        $this->verify_ajax();

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $email = isset( $_POST['email'] ) ? sanitize_email( wp_unslash( $_POST['email'] ) ) : '';
        $code = isset( $_POST['code'] ) ? sanitize_text_field( wp_unslash( $_POST['code'] ) ) : '';
        $company = isset( $_POST['company'] ) ? sanitize_text_field( wp_unslash( $_POST['company'] ) ) : '';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($email) || empty($code)) {
            wp_send_json_error(array('message' => 'Email and code are required'));
        }

        if (empty($company)) {
            wp_send_json_error(array('message' => 'Company name is required'));
        }

        $result = $this->api->verify_register_code($email, $code, $company, get_site_url());

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        // Save connection
        $this->settings->save_connection($result['token'], $result['account']);

        // If domain was auto-created, save it
        if (isset($result['domain']) && $result['domain']) {
            $domain = $result['domain'];
            $this->settings->save_domain($domain['id'], $domain['projectId'], array(
                'projectName' => $domain['projectName'],
                'domain' => $domain['domain'],
                'publicKey' => isset($domain['publicKey']) ? $domain['publicKey'] : '',
                'active' => true,
            ));
        }

        // New account: show the setup wizard on next page load
        $this->settings->arm_onboarding();

        wp_send_json_success(array(
            'account' => $result['account'],
            'domain' => isset($result['domain']) ? $result['domain'] : null,
        ));
    }

    /**
     * AJAX: Get comments for domain
     */
    public function ajax_get_comments() {
        $this->verify_ajax_read();  // All logged-in users can view comments

        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No project selected'));
            return;
        }

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax_read()
        $status = isset( $_POST['status'] ) ? sanitize_text_field( wp_unslash( $_POST['status'] ) ) : '';
        $limit = isset( $_POST['limit'] ) ? intval( $_POST['limit'] ) : 50;
        $offset = isset( $_POST['offset'] ) ? intval( $_POST['offset'] ) : 0;
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        $result = $this->api->get_comments($domain_id, $status, $limit, $offset);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
            return;
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Update comment status or priority
     */
    public function ajax_update_comment() {
        $this->verify_ajax_read();  // All logged-in users can update status/priority

        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No project selected'));
            return;
        }

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax_read()
        $comment_id = isset( $_POST['commentId'] ) ? sanitize_text_field( wp_unslash( $_POST['commentId'] ) ) : '';
        $status = isset( $_POST['status'] ) ? sanitize_text_field( wp_unslash( $_POST['status'] ) ) : null;
        $priority = isset( $_POST['priority'] ) ? sanitize_text_field( wp_unslash( $_POST['priority'] ) ) : null;
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($comment_id)) {
            wp_send_json_error(array('message' => 'Comment ID is required'));
            return;
        }

        if (empty($status) && empty($priority)) {
            wp_send_json_error(array('message' => 'Status or priority is required'));
            return;
        }

        $result = $this->api->update_comment($domain_id, $comment_id, $status, $priority);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
            return;
        }

        wp_send_json_success($result);
    }

    /**
     * Emit a diagnostic log line for reply-submission failures so the exact
     * bailout reason is visible when WP_DEBUG is on. Each failure branch uses
     * a unique `code` to distinguish nonce / validation / host / API failures.
     */
    private function log_reply_diag($code, $context = null) {
        if (defined('WP_DEBUG') && WP_DEBUG) {
            // phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log -- Debug-only, gated by WP_DEBUG
            error_log('[SimCo] reply: ' . $code . ' ctx=' . wp_json_encode($context));
        }
    }

    /**
     * AJAX: Add reply to comment
     */
    public function ajax_add_reply() {
        $this->verify_ajax_read();  // All logged-in users can add replies

        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            $this->log_reply_diag('missing_project');
            wp_send_json_error(array('code' => 'missing_project', 'message' => 'No project selected'));
            return;
        }

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax_read()
        $comment_id = isset( $_POST['commentId'] ) ? sanitize_text_field( wp_unslash( $_POST['commentId'] ) ) : '';
        $text = isset( $_POST['text'] ) ? sanitize_textarea_field( wp_unslash( $_POST['text'] ) ) : '';
        $content_type = isset( $_SERVER['CONTENT_TYPE'] ) ? sanitize_text_field( wp_unslash( $_SERVER['CONTENT_TYPE'] ) ) : '';
        $has_file = ! empty( $_FILES['file'] ) && ! empty( $_FILES['file']['tmp_name'] );
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($comment_id)) {
            $this->log_reply_diag('missing_comment', array('content_type' => $content_type));
            wp_send_json_error(array('code' => 'missing_comment', 'message' => 'Comment ID is required'));
            return;
        }

        if (empty($text) && ! $has_file) {
            $this->log_reply_diag('missing_text', array('content_type' => $content_type));
            wp_send_json_error(array('code' => 'missing_text', 'message' => 'Reply text is required'));
            return;
        }

        // Get current user info
        $current_user = wp_get_current_user();
        $name = $current_user->display_name;
        $email = $current_user->user_email;

        // Check if file was uploaded
        if ( $has_file ) {
            // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized, WordPress.Security.NonceVerification.Missing -- Validated below, nonce verified in verify_ajax()
            $file = $_FILES['file'];

            // Validate the uploaded file
            if ( ! is_uploaded_file( $file['tmp_name'] ) ) {
                $this->log_reply_diag('invalid_upload', array('error' => $file['error'] ?? null));
                wp_send_json_error( array( 'code' => 'invalid_upload', 'message' => 'Invalid file upload' ) );
                return;
            }

            // Check file type
            $allowed_types = array( 'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf' );
            $finfo = finfo_open( FILEINFO_MIME_TYPE );
            $mime_type = finfo_file( $finfo, $file['tmp_name'] );
            finfo_close( $finfo );

            if ( ! in_array( $mime_type, $allowed_types, true ) ) {
                $this->log_reply_diag('bad_mime', array('mime' => $mime_type));
                wp_send_json_error( array( 'code' => 'bad_mime', 'message' => 'File type not allowed. Allowed: images and PDF.' ) );
                return;
            }

            // Check file size (max 10MB)
            $max_size = 10 * 1024 * 1024;
            if ( $file['size'] > $max_size ) {
                $this->log_reply_diag('file_too_large', array('size' => $file['size']));
                wp_send_json_error( array( 'code' => 'file_too_large', 'message' => 'File too large (max 10MB)' ) );
                return;
            }

            $result = $this->api->add_reply_with_file(
                $domain_id,
                $comment_id,
                $text,
                $name,
                $email,
                $file
            );
        } else {
            $result = $this->api->add_reply($domain_id, $comment_id, $text, $name, $email);
        }

        if (isset($result['error'])) {
            $this->log_reply_diag('api_error', array(
                'error' => $result['error'],
                'status' => $result['status'] ?? null,
                'with_file' => $has_file,
            ));
            wp_send_json_error(array(
                'code' => 'api_error',
                'message' => $result['error'],
                'status' => $result['status'] ?? null,
            ));
            return;
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Mark comments as seen (update last seen count)
     */
    public function ajax_mark_comments_seen() {
        $this->verify_ajax_read();  // All logged-in users can mark as seen

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax_read()
        $todo_count = isset( $_POST['todoCount'] ) ? intval( $_POST['todoCount'] ) : 0;

        // Save the current todo count as last seen
        $this->settings->save_last_seen_todo_count($todo_count);

        // Clear the cached new comments count
        delete_transient('simco_new_comments_count');

        wp_send_json_success(array('lastSeenCount' => $todo_count));
    }

    /**
     * AJAX: Sync all WordPress users to SimpleCommenter
     */
    public function ajax_sync_all_users() {
        $this->verify_ajax();

        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No project selected'));
            return;
        }

        // Get all WordPress users
        $wp_users = $this->get_wordpress_users();

        // Get admin roles setting for permission check
        $admin_roles = $this->settings->get_admin_roles();

        $synced = 0;
        $skipped = 0;
        $errors = 0;
        $error_details = array();

        foreach ($wp_users as $wp_user) {
            $email = $wp_user['email'];
            $name = $wp_user['name'];
            $role = $wp_user['role'];

            // Check if WP administrator
            $is_wp_admin = ($role === 'administrator');

            // Check if user has SC management permission
            $has_manage_permission = in_array($role, $admin_roles);

            // Sync the user
            $result = $this->api->sync_wp_user(
                $domain_id,
                $email,
                $name,
                $role,
                $is_wp_admin,
                $has_manage_permission
            );

            if (isset($result['error'])) {
                // Log the error for debugging (only in debug mode)
                if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
                    // phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log, WordPress.PHP.DevelopmentFunctions.error_log_print_r -- Debug logging
                    error_log( 'SimpleCommenter sync error for ' . $email . ': ' . print_r( $result, true ) );
                }

                // Check if it's a "member limit reached" error - skip silently
                if (isset($result['code']) && $result['code'] === 'MEMBER_LIMIT_REACHED') {
                    $skipped++;
                } else {
                    $errors++;
                    // Include HTTP code in error message if available
                    $error_msg = $result['error'];
                    if (isset($result['code']) && $result['code'] > 0) {
                        $error_msg .= ' (HTTP ' . $result['code'] . ')';
                    }
                    $error_details[] = array(
                        'email' => $email,
                        'error' => $error_msg,
                    );
                }
            } elseif (!isset($result['success']) && !isset($result['email'])) {
                // Unexpected response format
                if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
                    // phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log, WordPress.PHP.DevelopmentFunctions.error_log_print_r -- Debug logging
                    error_log( 'SimpleCommenter sync unexpected response for ' . $email . ': ' . print_r( $result, true ) );
                }
                $errors++;
                $error_details[] = array(
                    'email' => $email,
                    'error' => 'Unexpected API response',
                );
            } else {
                $synced++;
            }
        }

        wp_send_json_success(array(
            'synced' => $synced,
            'skipped' => $skipped,
            'errors' => $errors,
            'total' => count($wp_users),
            'errorDetails' => $error_details,
        ));
    }

    /**
     * AJAX: Get upgrade link (login link with redirect to pricing page)
     */
    public function ajax_get_upgrade_link() {
        $this->verify_ajax();

        $current_user = wp_get_current_user();
        $domain_id = $this->settings->get_domain_id();

        // Get user's primary role
        $wp_role = !empty($current_user->roles) ? $current_user->roles[0] : 'subscriber';

        // Check if user is WP administrator
        $is_wp_admin = current_user_can('administrator');

        // Check if user has SC management permission (based on admin_roles setting)
        $has_manage_permission = $this->settings->current_user_can_manage();

        // Use the wp-login endpoint with redirect to pricing page
        $result = $this->api->get_wp_login_link(
            $current_user->user_email,
            $current_user->display_name,
            $wp_role,
            $is_wp_admin,
            $has_manage_permission,
            $domain_id ?: '',
            '/app/pricing',  // Redirect to pricing page after login
            $current_user->ID
        );

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
            return;
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Sync current WordPress user to SimpleCommenter
     * Used when user clicks "Connect to SimpleCommenter" button
     */
    public function ajax_sync_current_user() {
        $this->verify_ajax_read();  // Any logged-in user can sync themselves

        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No project selected'));
            return;
        }

        $current_user = wp_get_current_user();

        // Get user's primary role
        $wp_role = !empty($current_user->roles) ? $current_user->roles[0] : 'subscriber';

        // Check if user is WP administrator
        $is_wp_admin = current_user_can('administrator');

        // Check if user has SC management permission (based on admin_roles setting)
        $has_manage_permission = $this->settings->current_user_can_manage();

        // Sync the user
        $result = $this->api->sync_wp_user(
            $domain_id,
            $current_user->user_email,
            $current_user->display_name,
            $wp_role,
            $is_wp_admin,
            $has_manage_permission
        );

        if (isset($result['error'])) {
            // Provide user-friendly error messages
            $message = $result['error'];
            if (isset($result['code']) && $result['code'] === 'MEMBER_LIMIT_REACHED') {
                $message = 'Team member limit reached. Please ask the account owner to upgrade or remove an existing member.';
            }
            wp_send_json_error(array('message' => $message));
            return;
        }

        // Set transient to mark user as synced
        set_transient('simco_synced_user_' . $current_user->ID, true, DAY_IN_SECONDS);

        wp_send_json_success(array(
            'synced' => true,
            'email' => $current_user->user_email,
            'role' => $is_wp_admin ? 'user' : ($has_manage_permission ? 'team' : 'client'),
        ));
    }

    /**
     * Sanitize account data from JSON
     *
     * @param array $account Raw account data
     * @return array Sanitized account data
     */
    private function sanitize_account_data($account) {
        if (!is_array($account)) {
            return array();
        }

        $sanitized = array(
            'email' => isset($account['email']) ? sanitize_email($account['email']) : '',
            'company' => isset($account['company']) ? sanitize_text_field($account['company']) : '',
            'name' => isset($account['name']) ? sanitize_text_field($account['name']) : '',
            'tier' => isset($account['tier']) ? sanitize_text_field($account['tier']) : '',
            'createdAt' => isset($account['createdAt']) ? sanitize_text_field($account['createdAt']) : '',
        );

        // Handle nested trial data
        if (isset($account['trial']) && is_array($account['trial'])) {
            $sanitized['trial'] = array(
                'isTrial' => isset($account['trial']['isTrial']) ? (bool) $account['trial']['isTrial'] : false,
                'isPaid' => isset($account['trial']['isPaid']) ? (bool) $account['trial']['isPaid'] : false,
                'tier' => isset($account['trial']['tier']) ? sanitize_text_field($account['trial']['tier']) : '',
                'daysRemaining' => isset($account['trial']['daysRemaining']) ? absint($account['trial']['daysRemaining']) : 0,
                'expired' => isset($account['trial']['expired']) ? (bool) $account['trial']['expired'] : false,
            );
        }

        // Handle nested domain data
        if (isset($account['domain']) && is_array($account['domain'])) {
            $sanitized['domain'] = $this->sanitize_domain_data($account['domain']);
        }

        return $sanitized;
    }

    /**
     * Sanitize domain data from JSON
     *
     * @param array $domain Raw domain data
     * @return array Sanitized domain data
     */
    private function sanitize_domain_data($domain) {
        if (!is_array($domain)) {
            return array();
        }

        return array(
            'id' => isset($domain['id']) ? sanitize_text_field($domain['id']) : '',
            'projectId' => isset($domain['projectId']) ? sanitize_text_field($domain['projectId']) : '',
            'projectName' => isset($domain['projectName']) ? sanitize_text_field($domain['projectName']) : '',
            'domain' => isset($domain['domain']) ? sanitize_text_field($domain['domain']) : '',
            'publicKey' => isset($domain['publicKey']) ? sanitize_text_field($domain['publicKey']) : '',
            'active' => isset($domain['active']) ? (bool) $domain['active'] : true,
        );
    }

    /**
     * Recursively sanitize settings array
     *
     * @param array $settings Raw settings data
     * @return array Sanitized settings data
     */
    private function sanitize_settings_array($settings) {
        if (!is_array($settings)) {
            return array();
        }

        $sanitized = array();
        foreach ($settings as $key => $value) {
            $key = preg_replace('/[^a-zA-Z0-9_\-]/', '', $key);
            if (is_array($value)) {
                $sanitized[$key] = $this->sanitize_settings_array($value);
            } elseif (is_bool($value)) {
                $sanitized[$key] = (bool) $value;
            } elseif (is_numeric($value)) {
                $sanitized[$key] = is_float($value + 0) ? (float) $value : (int) $value;
            } else {
                $sanitized[$key] = sanitize_text_field($value);
            }
        }
        return $sanitized;
    }
}
