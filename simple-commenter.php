<?php
/**
 * Plugin Name: Simple Commenter - Website Feedback tool
 * Plugin URI: https://simplecommenter.com
 * Description: The website feedback tool your clients will actually use. Collect visual feedback with screenshots, annotations, and file uploads—directly on your WordPress site.
 * Version: 2.2.2
 * Author: Simple Commenter
 * Author URI: https://ander.ee
 * License: GPL v2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: simple-commenter
 */

// Prevent direct access
if (!defined('ABSPATH')) {
    exit;
}

// Plugin constants
define('SIMCO_VERSION', '2.2.2');
define('SIMCO_PLUGIN_DIR', plugin_dir_path(__FILE__));
define('SIMCO_PLUGIN_URL', plugin_dir_url(__FILE__));
define('SIMCO_API_BASE', 'https://www.simplecommenter.com/api');

// Autoload classes
require_once SIMCO_PLUGIN_DIR . 'includes/class-simco-api.php';
require_once SIMCO_PLUGIN_DIR . 'includes/class-simco-settings.php';
require_once SIMCO_PLUGIN_DIR . 'includes/class-simco-admin.php';
require_once SIMCO_PLUGIN_DIR . 'includes/class-simco-script-injector.php';

/**
 * Main SimpleCommenter class
 */
class SimpleCommenter {

    /**
     * Singleton instance
     */
    private static $instance = null;

    /**
     * API client instance
     */
    private $api;

    /**
     * Settings manager instance
     */
    private $settings;

    /**
     * Admin controller instance
     */
    private $admin;

    /**
     * Script injector instance
     */
    private $injector;

    /**
     * Get singleton instance
     */
    public static function get_instance() {
        if (null === self::$instance) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    /**
     * Constructor
     */
    private function __construct() {
        $this->api = new Simco_API();
        $this->settings = new Simco_Settings();
        $this->admin = new Simco_Admin($this->api, $this->settings);
        $this->injector = new Simco_Script_Injector($this->settings, $this->api);

        add_action('init', array($this, 'init'));
    }

    /**
     * Initialize plugin
     */
    public function init() {
        // Note: load_plugin_textdomain() is not needed for plugins hosted on WordPress.org
        // since WordPress 4.6+. WordPress automatically loads translations.

        // Initialize admin
        if (is_admin()) {
            $this->admin->init();
        }

        // Initialize script injector
        $this->injector->init();
    }

    /**
     * Get API client
     */
    public function get_api() {
        return $this->api;
    }

    /**
     * Get settings manager
     */
    public function get_settings() {
        return $this->settings;
    }
}

/**
 * Initialize plugin
 */
add_action('plugins_loaded', function() {
    SimpleCommenter::get_instance();
});

/**
 * Activation hook
 */
register_activation_hook(__FILE__, function() {
    // Create default options
    add_option('simco_integration_token', '');
    add_option('simco_domain_id', '');
    add_option('simco_project_id', '');
    add_option('simco_settings', array());
    add_option('simco_account_info', array());

    // Flush rewrite rules
    flush_rewrite_rules();
});

/**
 * Deactivation hook
 */
register_deactivation_hook(__FILE__, function() {
    // Optionally disconnect on deactivation
    // This is commented out to preserve connection on deactivation
    // $api = new Simco_API();
    // $api->disconnect();

    // Clear cached data
    delete_transient('simco_account_cache');
    delete_transient('simco_domains_cache');
});

/**
 * Uninstall hook (only runs when plugin is deleted)
 */
register_uninstall_hook(__FILE__, 'simco_uninstall');

function simco_uninstall() {
    // Disconnect from SimpleCommenter
    $api = new Simco_API();
    $api->disconnect();

    // Remove all options
    delete_option('simco_integration_token');
    delete_option('simco_dead_token');
    delete_option('simco_domain_id');
    delete_option('simco_project_id');
    delete_option('simco_settings');
    delete_option('simco_account_info');
    delete_option('simco_onboarding_pending');
    delete_option('simco_onboarding_completed_at');
    delete_option('simco_onboarding_result');
    delete_option('simco_comment_mode');
    delete_option('simco_js_api');
    delete_option('simco_last_sync_at');

    // Clear transients
    delete_transient('simco_account_cache');
    delete_transient('simco_domains_cache');

    // Remove per-user meta for owner verification and inbox seen cursor
    delete_metadata('user', 0, 'simco_owner_verified', '', true);
    delete_metadata('user', 0, 'simco_owner_verified_at', '', true);
    delete_metadata('user', 0, 'simco_seen_at', '', true);
}
