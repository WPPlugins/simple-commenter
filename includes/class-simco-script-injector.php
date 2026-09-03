<?php
/**
 * SimpleCommenter Script Injector
 *
 * Handles injection of the SimpleCommenter widget script into WordPress pages
 */

if (!defined('ABSPATH')) {
    exit;
}

class Simco_Script_Injector {

    /**
     * Settings manager instance
     */
    private $settings;

    /**
     * API client instance
     */
    private $api;

    /**
     * Inline scripts to be added before the widget
     */
    private $inline_scripts = array();

    /**
     * Constructor
     *
     * @param Simco_Settings $settings Settings manager
     * @param Simco_API $api API client (optional)
     */
    public function __construct($settings, $api = null) {
        $this->settings = $settings;
        $this->api = $api;
    }

    /**
     * Emit a diagnostic log line identifying the exact injection gate that
     * prevented the widget from loading. Enabled only when WP_DEBUG is on.
     */
    private function log_skip($reason, $context = null) {
        if (defined('WP_DEBUG') && WP_DEBUG) {
            // phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log -- Debug-only, gated by WP_DEBUG
            error_log('[SimCo] skip: ' . $reason . ' ctx=' . wp_json_encode($context));
        }
    }

    /**
     * Initialize script injection
     */
    public function init() {
        // Only inject on frontend
        if (is_admin()) {
            return;
        }

        // Skip page builder editors (they render on the frontend URL)
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only check, no data processing
        if (isset($_GET['bricks']) || isset($_GET['bricksIframe'])) {
            $this->log_skip('page_builder_iframe');
            return;
        }

        // Periodically sync settings from API to stay in sync with dashboard changes
        $this->maybe_sync_settings();

        // Check if widget should be active
        if (!$this->settings->is_widget_active()) {
            $domain_settings = $this->settings->get_domain_settings();
            $trial = method_exists($this->settings, 'get_trial_info')
                ? $this->settings->get_trial_info()
                : null;
            $this->log_skip('widget_not_active', array(
                'connected'   => $this->settings->is_connected(),
                'project_id'  => $this->settings->get_project_id(),
                'active_flag' => array_key_exists('active', (array) $domain_settings)
                    ? $domain_settings['active']
                    : '(missing)',
                'trial'       => $trial,
            ));
            return;
        }

        // Conditional loading (?feedback=true gating) is deliberately NOT
        // enforced here: page caches (LiteSpeed, WP Rocket, CDNs) serve HTML
        // generated without the query param, so a server-side skip breaks the
        // widget for cached visits. The ~3KB loader script always loads and
        // performs the param check in the browser instead.

        // Skip loading entirely if current user's role is not enabled
        if (!$this->is_current_user_enabled()) {
            $this->log_skip('user_role_disabled', array(
                'wp_users_only' => $this->settings->get_wp_users_only(),
                'logged_in'     => is_user_logged_in(),
                'enabled_roles' => $this->settings->get_enabled_roles(),
            ));
            return;
        }

        // Hook into wp_enqueue_scripts for proper script loading
        // This now handles all script injection via wp_add_inline_script
        add_action('wp_enqueue_scripts', array($this, 'enqueue_widget_script'));

        // Auto-sync WordPress users as clients (runs once per session)
        if ($this->settings->get_auto_sync_clients()) {
            add_action('wp_footer', array($this, 'sync_current_user'));
        }
    }

    /**
     * Check if the current user's role is enabled for the widget
     *
     * @return bool True if user should see the widget
     */
    private function is_current_user_enabled() {
        $wp_users_only = $this->settings->get_wp_users_only();

        // "WP users only" mode: don't load script for non-logged-in users
        if ($wp_users_only) {
            if (!is_user_logged_in()) {
                return false;
            }

            // Check role filter for logged-in users
            $enabled_roles = $this->settings->get_enabled_roles();
            if (!empty($enabled_roles)) {
                $user = wp_get_current_user();
                foreach ($user->roles as $role) {
                    if (in_array($role, $enabled_roles)) {
                        return true;
                    }
                }
                return false;
            }

            return true;
        }

        // "No login required" and "SC login required" modes: load for everyone
        return true;
    }

    /**
     * Get role-based access control script content
     * Returns script that sets window.simpleCommenterDisabled based on user role
     * Kept as a secondary safeguard alongside is_current_user_enabled()
     *
     * @return string|null Script content or null if not needed
     */
    private function get_role_access_script() {
        $enabled_roles = $this->settings->get_enabled_roles();

        // If no roles configured, enable for everyone (no script needed)
        if (empty($enabled_roles)) {
            return null;
        }

        // Script is only injected for enabled users (init() already filters),
        // but keep the flag as a belt-and-suspenders safeguard
        return 'window.simpleCommenterDisabled = false;';
    }

    /**
     * Enqueue the widget script and add inline scripts
     */
    public function enqueue_widget_script() {
        // Prefer public key embed identifier, fallback to legacy domain identifier.
        $identifier = $this->settings->get_script_identifier();
        $identifier_param = $this->settings->get_script_identifier_param();

        if (empty($identifier)) {
            $settings = $this->settings->get_domain_settings();
            $this->log_skip('empty_identifier', array(
                'publicKey'  => isset($settings['publicKey']) ? $settings['publicKey'] : '(missing)',
                'domain'     => isset($settings['domain']) ? $settings['domain'] : '(missing)',
                'project_id' => $this->settings->get_project_id(),
            ));
            return;
        }

        // Build script URL
        $script_url = 'https://www.simplecommenter.com/js/comments.min.js';
        $script_url = add_query_arg($identifier_param, $identifier, $script_url);

        // Check WordPress version for script loading strategy support (6.3+)
        global $wp_version;
        $supports_strategy = version_compare($wp_version, '6.3', '>=');

        if ($supports_strategy) {
            // WordPress 6.3+ - use strategy parameter
            wp_register_script(
                'simple-commenter-widget',
                $script_url,
                array(),
                SIMCO_VERSION,
                array(
                    'strategy' => 'defer',
                    'in_footer' => true,
                )
            );
        } else {
            // Older WordPress - use traditional in_footer
            wp_register_script(
                'simple-commenter-widget',
                $script_url,
                array(),
                SIMCO_VERSION,
                true // in_footer
            );
            // Add defer attribute via filter
            add_filter('script_loader_tag', array($this, 'add_defer_attribute'), 10, 2);
        }

        wp_enqueue_script('simple-commenter-widget');

        // Add role-based access control inline script (before widget loads)
        $role_script = $this->get_role_access_script();
        if ($role_script) {
            wp_add_inline_script('simple-commenter-widget', $role_script, 'before');
        }

        // Add user info inline script (before widget loads)
        $user_script = $this->get_user_info_script();
        if ($user_script) {
            wp_add_inline_script('simple-commenter-widget', $user_script, 'before');
        }
    }

    /**
     * Add defer attribute to script tag (for older WordPress)
     */
    public function add_defer_attribute($tag, $handle) {
        if ($handle === 'simple-commenter-widget') {
            return str_replace(' src', ' defer src', $tag);
        }
        return $tag;
    }

    /**
     * Get user info script content for widget auto-login
     * Returns script that sets window.simpleCommenterUser with user details
     * Also includes token for automatic login if available
     *
     * @return string|null Script content or null if not applicable
     */
    private function get_user_info_script() {
        if (!is_user_logged_in() || !$this->api) {
            return null;
        }

        $user = wp_get_current_user();
        $domain_id = $this->settings->get_domain_id();

        // Build user info for the widget
        $user_info = array(
            'email' => $user->user_email,
            'name' => $user->display_name,
        );

        $script = 'window.simpleCommenterUser = ' . wp_json_encode($user_info) . ';';

        // Preferred path: JS API identity verification. WordPress vouches for
        // the logged-in user with an HMAC over "externalId:email" using the
        // project secret (same contract as any other backend, see
        // /docs/js-api/identity-verification). No API call per page view, and
        // owners and team members keep their real role.
        if ($this->settings->has_js_api_identity() && !empty($domain_id)) {
            $js = $this->settings->get_js_api();
            $email = trim($user->user_email);
            $external_id = 'wp-user-' . intval($user->ID);
            $identity = array(
                'user' => array(
                    'email' => $email,
                    'name' => $user->display_name,
                    'externalId' => $external_id,
                ),
                'userHash' => hash_hmac('sha256', $external_id . ':' . $email, $js['secret']),
            );
            $script .= 'window.simpleCommenterSettings = Object.assign(window.simpleCommenterSettings || {}, '
                . wp_json_encode($identity) . ');';
            return $script;
        }

        // Legacy path (no JS API secret yet, or free plan): fetch a client
        // token server-side and place it in localStorage before the widget loads.
        $auto_login = $this->settings->get_auto_sync_clients()
            || $this->settings->get_comment_mode() === 'wpauto';
        if ($auto_login && !empty($domain_id)) {
            $token_data = $this->get_cached_client_token($user->user_email, $domain_id);

            if ($token_data && isset($token_data['token'])) {
                // Add token injection script for automatic login
                // This stores token in localStorage before comments.js loads
                $script .= sprintf(
                    '(function() {
                        try {
                            var stored = localStorage.getItem("simpleCommenterUserData");
                            var userData = stored ? JSON.parse(stored) : {};
                            if (!userData.token || userData.email !== %s) {
                                userData.token = %s;
                                userData.email = %s;
                                userData.name = %s;
                                userData.role = "client";
                                userData.login = true;
                                localStorage.setItem("simpleCommenterUserData", JSON.stringify(userData));
                            }
                        } catch(e) { console.error("SC auto-login error:", e); }
                    })();',
                    wp_json_encode($user->user_email),
                    wp_json_encode($token_data['token']),
                    wp_json_encode($user->user_email),
                    wp_json_encode($token_data['name'] ?: $user->display_name)
                );
            }
        }

        return $script;
    }

    /**
     * Get cached client token or fetch new one
     *
     * @param string $email User email
     * @param string $domain_id Domain ID
     * @return array|null Token data or null
     */
    private function get_cached_client_token($email, $domain_id) {
        $cache_key = 'simco_client_token_' . md5($email . $domain_id);
        $cached = get_transient($cache_key);

        if ($cached !== false) {
            return $cached;
        }

        // Fetch token from API
        $result = $this->api->get_client_token($domain_id, $email);

        if (!isset($result['error']) && isset($result['token'])) {
            // Cache for 1 day (tokens are valid for 30 days)
            set_transient($cache_key, $result, DAY_IN_SECONDS);
            return $result;
        }

        return null;
    }

    /**
     * Sync current WordPress user to SimpleCommenter based on their role
     *
     * Role mapping:
     * - WordPress Administrator -> SimpleCommenter member (role: "user")
     * - WordPress user with SC management permission -> SimpleCommenter member (role: "team")
     * - Everyone else -> SimpleCommenter client
     *
     * Uses transient to avoid syncing on every page load
     */
    public function sync_current_user() {
        if (!is_user_logged_in() || !$this->api) {
            return;
        }

        $user = wp_get_current_user();
        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            return;
        }

        // Use transient to only sync once per day per user
        $transient_key = 'simco_synced_user_' . $user->ID;
        if (get_transient($transient_key)) {
            return;
        }

        // Get user's primary role
        $wp_role = !empty($user->roles) ? $user->roles[0] : 'subscriber';

        // Check if user is WP administrator
        $is_wp_admin = user_can($user, 'administrator');

        // Check if user has SC management permission (based on admin_roles setting)
        $admin_roles = $this->settings->get_admin_roles();
        $has_manage_permission = false;
        foreach ($user->roles as $role) {
            if (in_array($role, $admin_roles)) {
                $has_manage_permission = true;
                break;
            }
        }

        // Sync user with proper role mapping
        $result = $this->api->sync_wp_user(
            $domain_id,
            $user->user_email,
            $user->display_name,
            $wp_role,
            $is_wp_admin,
            $has_manage_permission
        );

        // Set transient to avoid repeated syncs (1 day)
        if (!isset($result['error'])) {
            set_transient($transient_key, true, DAY_IN_SECONDS);
        }
    }

    /**
     * Get the script tag HTML (for display in admin)
     *
     * @return string Script tag HTML
     */
    public function get_script_tag() {
        $identifier = $this->settings->get_script_identifier();
        $identifier_param = $this->settings->get_script_identifier_param();

        if (empty($identifier)) {
            return '';
        }

        return sprintf(
            '<script src="https://www.simplecommenter.com/js/comments.min.js?%1$s=%2$s" defer></script>', // phpcs:ignore WordPress.WP.EnqueuedResources.NonEnqueuedScript -- Returns HTML string for display purposes, not actual script injection
            esc_attr( $identifier_param ),
            esc_attr( $identifier )
        );
    }

    /**
     * Periodically sync domain settings from the API
     *
     * Ensures frontend behavior stays in sync when settings are changed
     * on the SimpleCommenter web dashboard.
     */
    private function maybe_sync_settings() {
        if (!$this->api) {
            return;
        }

        $domain_id = $this->settings->get_domain_id();
        if (empty($domain_id)) {
            return;
        }

        // Check if we've synced recently (every 15 minutes)
        $transient_key = 'simco_settings_synced';
        if (get_transient($transient_key)) {
            return;
        }

        // Set transient first to prevent concurrent refreshes
        set_transient($transient_key, true, 15 * MINUTE_IN_SECONDS);

        $fresh_settings = $this->api->get_domain_settings($domain_id);
        if (!isset($fresh_settings['error'])) {
            $this->settings->save_domain(
                $domain_id,
                $this->settings->get_project_id(),
                $fresh_settings
            );
        }

        // Keep the identity secret current (dashboard rotations have a 24h grace).
        // If the project somehow lost its secret, ask for a new one right away
        // rather than signing users with a key the API no longer knows.
        if ($this->settings->get_comment_mode() === 'wpauto') {
            $js = $this->api->get_js_api($domain_id);
            if (!isset($js['error']) && empty($js['secret'])) {
                $js = $this->api->enable_js_api($domain_id);
            }
            if (!isset($js['error'])) {
                $this->settings->save_js_api($js);
            }
        }
    }
}
