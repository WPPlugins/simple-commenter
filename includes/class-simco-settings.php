<?php
/**
 * SimpleCommenter Settings Manager
 *
 * Handles plugin settings storage and retrieval
 */

if (!defined('ABSPATH')) {
    exit;
}

class Simco_Settings {

    /**
     * Check if plugin is connected to SimpleCommenter
     *
     * @return bool
     */
    public function is_connected() {
        return !empty(get_option('simco_integration_token', ''));
    }

    /**
     * Get integration token
     *
     * @return string
     */
    public function get_token() {
        return get_option('simco_integration_token', '');
    }

    /**
     * Get project ID
     *
     * @return string
     */
    public function get_project_id() {
        return get_option('simco_project_id', '');
    }

    /**
     * Get domain hostname (for widget script URL)
     * Returns the actual domain hostname, falling back to projectId
     *
     * @return string
     */
    public function get_domain_hostname() {
        $settings = $this->get_domain_settings();
        // Use actual domain hostname if available, otherwise fall back to projectId
        if (!empty($settings['domain'])) {
            return $settings['domain'];
        }
        return $this->get_project_id();
    }

    /**
     * Get embed script identifier value
     * Prefers public key, falls back to domain, then projectId.
     *
     * @return string
     */
    public function get_script_identifier() {
        $settings = $this->get_domain_settings();

        if (!empty($settings['publicKey'])) {
            return $settings['publicKey'];
        }

        if (!empty($settings['domain'])) {
            return $settings['domain'];
        }

        return $this->get_project_id();
    }

    /**
     * Get embed script identifier query parameter name
     * Uses "id" for public key embeds and "domain" for legacy embeds.
     *
     * @return string
     */
    public function get_script_identifier_param() {
        $settings = $this->get_domain_settings();

        if (!empty($settings['publicKey'])) {
            return 'id';
        }

        return 'domain';
    }

    /**
     * Get domain ID
     *
     * @return string
     */
    public function get_domain_id() {
        return get_option('simco_domain_id', '');
    }

    /**
     * Get domain settings
     *
     * @return array
     */
    public function get_domain_settings() {
        return get_option('simco_settings', array());
    }

    /**
     * Get account info
     *
     * @return array
     */
    public function get_account_info() {
        return get_option('simco_account_info', array());
    }

    /**
     * Save connection data
     *
     * @param string $token Integration token
     * @param array $account_info Account information
     */
    public function save_connection($token, $account_info) {
        update_option('simco_integration_token', $token);
        update_option('simco_account_info', $account_info);
        // Signing in again can return the same token, so the mark goes either way
        delete_option('simco_dead_token');

        // Clear caches
        delete_transient('simco_account_cache');
        delete_transient('simco_domains_cache');
    }

    /**
     * Save domain selection
     *
     * @param string $domain_id Domain ID
     * @param string $project_id Project ID
     * @param array $settings Domain settings
     */
    public function save_domain($domain_id, $project_id, $settings) {
        update_option('simco_domain_id', $domain_id);
        update_option('simco_project_id', $project_id);
        update_option('simco_settings', $settings);
    }

    /**
     * Clear domain selection only (keeps account connected)
     */
    public function clear_domain() {
        delete_option('simco_domain_id');
        delete_option('simco_project_id');
        delete_option('simco_settings');
        delete_option('simco_js_api');
    }

    /**
     * Clear all settings
     */
    public function clear_all() {
        delete_option('simco_integration_token');
        delete_option('simco_dead_token');
        delete_option('simco_domain_id');
        delete_option('simco_project_id');
        delete_option('simco_settings');
        delete_option('simco_account_info');
        delete_option('simco_enabled_roles');
        delete_option('simco_wp_users_only');
        delete_option('simco_onboarding_pending');
        delete_option('simco_onboarding_completed_at');
        delete_option('simco_onboarding_result');
        delete_option('simco_comment_mode');
        delete_option('simco_js_api');

        // Clear caches
        delete_transient('simco_account_cache');
        delete_transient('simco_domains_cache');
    }

    /**
     * Get trial information
     *
     * @return array|null Trial info or null if no account
     */
    public function get_trial_info() {
        $account = $this->get_account_info();

        if (empty($account)) {
            return null;
        }

        // Check if trial info is available from API response
        if (isset($account['trial'])) {
            return array(
                'is_trial' => $account['trial']['isTrial'],
                'is_paid' => $account['trial']['isPaid'],
                'tier' => $account['trial']['tier'],
                'days_remaining' => $account['trial']['daysRemaining'],
                'expired' => $account['trial']['expired'],
            );
        }

        // Calculate from account info
        $tier = isset($account['tier']) ? strtolower($account['tier']) : 'pro';
        $created_at = isset($account['createdAt']) ? $account['createdAt'] : null;

        $is_trial = ($tier === 'pro' || $tier === 'free');
        $days_remaining = 0;

        if ($is_trial && $created_at) {
            $created = new DateTime($created_at);
            $now = new DateTime();
            $diff = $now->diff($created)->days;
            $days_remaining = max(0, 14 - $diff);
        }

        return array(
            'is_trial' => $is_trial,
            'is_paid' => in_array($tier, array('pro_paid', 'business', 'unlimited', 'enterprise')),
            'tier' => $tier,
            'days_remaining' => $days_remaining,
            'expired' => $is_trial && $days_remaining <= 0,
        );
    }

    /**
     * Get enabled WordPress user roles
     *
     * @return array Array of role slugs that can use SimpleCommenter
     */
    public function get_enabled_roles() {
        return get_option('simco_enabled_roles', array());
    }

    /**
     * Save enabled WordPress user roles
     *
     * @param array $roles Array of role slugs
     */
    public function save_enabled_roles($roles) {
        update_option('simco_enabled_roles', $roles);
    }

    /**
     * Get WordPress-only access mode
     *
     * @return bool Whether widget is restricted to logged-in WordPress users only
     */
    public function get_wp_users_only() {
        return (bool) get_option('simco_wp_users_only', false);
    }

    /**
     * Save WordPress-only access mode
     *
     * @param bool $enabled Whether to restrict to WP users only
     */
    public function save_wp_users_only($enabled) {
        update_option('simco_wp_users_only', (bool) $enabled);
    }

    /**
     * Check whether a set of WordPress roles passes the widget's role filter.
     * The filter only applies in "WordPress users only" mode with at least one
     * enabled role; otherwise every role passes. Shared by the script injector
     * (current visitor) and the bulk "Sync now" action.
     *
     * @param array $roles Role slugs of the user being checked
     * @return bool True if a user with these roles can see the widget
     */
    public function is_role_enabled($roles) {
        if (!$this->get_wp_users_only()) {
            return true;
        }

        $enabled_roles = $this->get_enabled_roles();
        if (empty($enabled_roles)) {
            return true;
        }

        foreach ((array) $roles as $role) {
            if (in_array($role, $enabled_roles)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Get auto-sync clients setting
     *
     * @return bool Whether to auto-sync WordPress users as clients
     */
    public function get_auto_sync_clients() {
        return (bool) get_option('simco_auto_sync_clients', true);
    }

    /**
     * Save auto-sync clients setting
     *
     * @param bool $enabled Whether to enable auto-sync
     */
    public function save_auto_sync_clients($enabled) {
        update_option('simco_auto_sync_clients', (bool) $enabled);
    }

    /**
     * Check if post-registration onboarding is pending
     *
     * @return bool
     */
    public function is_onboarding_pending() {
        return (bool) get_option('simco_onboarding_pending', false)
            && !get_option('simco_onboarding_completed_at', 0);
    }

    /**
     * Arm the onboarding wizard (called only at registration time)
     */
    public function arm_onboarding() {
        update_option('simco_onboarding_pending', true);
        delete_option('simco_onboarding_completed_at');
        delete_option('simco_onboarding_result');
    }

    /**
     * Mark onboarding as finished
     *
     * @param bool $skipped Whether the user skipped instead of completing
     */
    public function complete_onboarding($skipped = false) {
        update_option('simco_onboarding_completed_at', time());
        update_option('simco_onboarding_result', $skipped ? 'skipped' : 'completed');
        delete_option('simco_onboarding_pending');
    }

    /**
     * Get admin roles (roles that can manage/disconnect SimpleCommenter)
     *
     * @return array Array of role slugs
     */
    public function get_admin_roles() {
        $roles = get_option('simco_admin_roles', array('administrator'));
        // Always include administrator
        if (!in_array('administrator', $roles)) {
            $roles[] = 'administrator';
        }
        return $roles;
    }

    /**
     * Save admin roles
     *
     * @param array $roles Array of role slugs
     */
    public function save_admin_roles($roles) {
        // Always include administrator
        if (!in_array('administrator', $roles)) {
            $roles[] = 'administrator';
        }
        update_option('simco_admin_roles', $roles);
    }

    /**
     * Check if current user can manage SimpleCommenter
     * Uses the simco_admin_roles setting configured in Management Permissions
     *
     * @return bool
     */
    public function current_user_can_manage() {
        if (!is_user_logged_in()) {
            return false;
        }

        // Administrators always have permission
        if (current_user_can('administrator')) {
            return true;
        }

        // Check if user's role is in the admin_roles setting
        $admin_roles = $this->get_admin_roles();
        $user = wp_get_current_user();

        foreach ($user->roles as $role) {
            if (in_array($role, $admin_roles)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Per-user "seen" cursor for the Feedback inbox (v2). Comments dated after
     * this timestamp count as unseen for that WordPress user.
     *
     * @param int $user_id WordPress user ID
     * @return int Unix timestamp (0 = never marked)
     */
    public function get_seen_at($user_id) {
        return (int) get_user_meta($user_id, 'simco_seen_at', true);
    }

    /**
     * @param int $user_id WordPress user ID
     * @param int $timestamp Unix timestamp
     */
    public function save_seen_at($user_id, $timestamp) {
        update_user_meta($user_id, 'simco_seen_at', (int) $timestamp);
    }

    /**
     * Who sees the widget (v2 Access model, question 1).
     * Derived from the WordPress-only gate and the project's conditional loading.
     *
     * @return string everyone | link | wp
     */
    public function get_visibility_mode() {
        if ($this->get_wp_users_only()) {
            return 'wp';
        }
        $settings = $this->get_domain_settings();
        if (!empty($settings['conditionalLoading'])) {
            return 'link';
        }
        return 'everyone';
    }

    /**
     * Who can leave feedback (v2 Access model, question 2).
     * Cloud sign-in settings remain authoritative when changed from the dashboard.
     *
     * @return string guest | signedin | wpauto
     */
    public function get_comment_mode() {
        $stored = get_option('simco_comment_mode', '');
        $settings = $this->get_domain_settings();
        if (array_key_exists('tokenAccess', $settings)) {
            if (empty($settings['tokenAccess'])) {
                return 'guest';
            }
            // Automatic WordPress identity is a local sign-in method, not a separate cloud access policy.
            if ($this->get_wp_users_only() && $stored === 'wpauto') {
                return 'wpauto';
            }
            return 'signedin';
        }
        if (in_array($stored, array('guest', 'signedin', 'wpauto'), true)) {
            return $stored;
        }
        if ($this->get_wp_users_only()) {
            return 'wpauto';
        }
        return 'guest';
    }

    /**
     * @param string $mode guest | signedin | wpauto
     */
    public function save_comment_mode($mode) {
        update_option('simco_comment_mode', $mode);
    }

    /**
     * JS API identity state for the bound project (v2 "WordPress users,
     * automatically"). Holds the project secret used to sign the logged-in
     * WordPress user for the widget, or the reason it could not be enabled.
     *
     * @return array { enabled: bool, secret: string, autoCreateClients: bool, fetchedAt: int, reason: string }
     */
    public function get_js_api() {
        $stored = get_option('simco_js_api', array());
        return is_array($stored) ? $stored : array();
    }

    /**
     * @param array $data Response of the /external/js-api endpoint
     */
    public function save_js_api($data) {
        update_option('simco_js_api', array(
            'enabled' => !empty($data['enabled']),
            'secret' => isset($data['secret']) ? (string) $data['secret'] : '',
            'autoCreateClients' => !isset($data['autoCreateClients']) || $data['autoCreateClients'],
            'fetchedAt' => time(),
            'reason' => '',
        ));
    }

    /**
     * Remember why identity could not be turned on (free plan, API error)
     *
     * @param string $reason Human readable reason
     */
    public function save_js_api_reason($reason) {
        $current = $this->get_js_api();
        $current['enabled'] = false;
        $current['reason'] = (string) $reason;
        $current['fetchedAt'] = time();
        update_option('simco_js_api', $current);
    }

    /**
     * True when the widget can sign WordPress users in through the JS API
     *
     * @return bool
     */
    public function has_js_api_identity() {
        $js = $this->get_js_api();
        return !empty($js['enabled']) && !empty($js['secret']);
    }

    /**
     * Check if widget should be active
     *
     * @return bool
     */
    public function is_widget_active() {
        // Must be connected
        if (!$this->is_connected()) {
            return false;
        }

        // Must have project selected
        if (empty($this->get_project_id())) {
            return false;
        }

        // Check domain settings
        $settings = $this->get_domain_settings();
        if (isset($settings['active']) && !$settings['active']) {
            return false;
        }

        // Check trial status
        $trial = $this->get_trial_info();
        if ($trial && $trial['expired']) {
            return false;
        }

        return true;
    }
}
