<?php
/**
 * SimpleCommenter Admin Controller (v2)
 *
 * Registers the plugin's admin pages (Feedback, Setup, Access, People,
 * Account), the WordPress dashboard widget and admin-bar item, boots the
 * React admin app, and serves its AJAX endpoints.
 */

if (!defined('ABSPATH')) {
    exit;
}

class Simco_Admin {

    const PAGE_SLUG = 'simple-commenter';

    /**
     * Transient holding the site's latest feedback (see get_recent_feedback)
     */
    const RECENT_FEEDBACK_CACHE = 'simco_recent_feedback';
    const CLIENT_FEEDBACK_CACHE = 'simco_recent_feedback_client';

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
        add_action('wp_dashboard_setup', array($this, 'add_dashboard_widget'));
        add_action('admin_bar_menu', array($this, 'add_admin_bar_item'), 90);
        add_action('admin_notices', array($this, 'render_dead_token_notice'));
        add_filter('plugin_action_links_' . plugin_basename(SIMCO_PLUGIN_DIR . 'simple-commenter.php'), array($this, 'plugin_action_links'));

        // AJAX handlers
        $actions = array(
            'connect', 'register', 'get_domains', 'select_domain', 'add_domain',
            'save_settings', 'disconnect', 'refresh_account', 'get_login_link',
            'save_google_auth', 'save_access', 'save_roles', 'get_members',
            'add_member', 'remove_member', 'assign_member', 'get_clients', 'add_client',
            'get_member_suggestions', 'approve_member_suggestion', 'dismiss_member_suggestion',
            'approve_client', 'remove_client', 'save_sync_settings',
            'complete_onboarding', 'save_admin_roles', 'send_login_code',
            'verify_login_code', 'send_register_code', 'verify_register_code',
            'get_signup_regions',
            'get_comments', 'update_comment', 'add_reply', 'mark_seen',
            'get_my_notifications', 'save_my_notifications',
            'sync_all_users', 'get_upgrade_link', 'sync_current_user',
            'start_owner_verify', 'check_owner_verify',
        );
        foreach ($actions as $action) {
            add_action('wp_ajax_simco_' . $action, array($this, 'ajax_' . $action));
        }
    }

    /**
     * True once an account is connected and a project is bound to this site
     */
    private function is_ready() {
        return $this->settings->is_connected() && !empty($this->settings->get_project_id());
    }

    /**
     * Add admin menu: one top-level item plus sub-pages
     */
    public function add_menu() {
        // Custom SVG icon (SimpleCommenter mono logo - uses currentColor for WordPress menu theming)
        $icon_svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 82 72" fill="currentColor"><path d="M70.3,2.6c-19.2-2.8-39.4-2.8-58.6,0C5.3,3.5.5,9.2.5,16v25.2c0,6.8,4.7,12.4,11.3,13.4,4.1.6,8.4,1,12.7,1.4.3,0,.6,0,.9,0v12.7c0,1.1.7,2.1,1.7,2.5.3.1.7.2,1.1.2.7,0,1.4-.3,1.9-.8l12.4-12.4c.6-.6,1.3-1,1.9-1.3.9-.3,1.6-.5,2.3-.5,7.6-.2,15.6-.9,23.6-2,6.4-.9,11.3-6.7,11.3-13.4V16c0-6.8-4.8-12.5-11.2-13.4ZM76,18.9c-1.5-2.8-4.3-5-7.8-5.4-7.7-1.1-15.5-1.6-23.4-1.6s-15.8.5-23.5,1.6c-5.3.7-9,5.1-9,10.1v18.9c0,2.7,1.1,5.2,2.9,7-.9-.1-1.8-.2-2.6-.3-3.8-.6-6.6-3.9-6.6-8V16c0-4,2.8-7.5,6.5-8,9.3-1.4,18.9-2.1,28.5-2.1s19.2.7,28.5,2.1c3.7.5,6.5,3.9,6.5,8v2.9Z"/></svg>';
        $icon_base64 = 'data:image/svg+xml;base64,' . base64_encode($icon_svg);

        $ready = $this->is_ready();
        $badge_count = $ready ? $this->get_unseen_count(get_current_user_id()) : 0;
        $badge = $badge_count > 0 ? ' <span class="awaiting-mod">' . intval($badge_count) . '</span>' : '';

        add_menu_page(
            __('Simple Commenter', 'simple-commenter'),
            __('Simple Commenter', 'simple-commenter') . $badge,
            'read',  // Allow all logged-in users to see the menu
            self::PAGE_SLUG,
            array($this, 'render_page'),
            $icon_base64,
            80
        );

        // First sub-item reuses the parent slug so WordPress shows one entry
        $first_label = $ready ? __('Feedback', 'simple-commenter') : __('Setup', 'simple-commenter');
        add_submenu_page(self::PAGE_SLUG, $first_label, $first_label . $badge, 'read', self::PAGE_SLUG, array($this, 'render_page'));

        if ($ready && $this->settings->current_user_can_manage()) {
            add_submenu_page(self::PAGE_SLUG, __('Widget', 'simple-commenter'), __('Widget', 'simple-commenter'), 'read', self::PAGE_SLUG . '-widget', array($this, 'render_page'));
            add_submenu_page(self::PAGE_SLUG, __('Access', 'simple-commenter'), __('Access', 'simple-commenter'), 'read', self::PAGE_SLUG . '-access', array($this, 'render_page'));
            add_submenu_page(self::PAGE_SLUG, __('People', 'simple-commenter'), __('People', 'simple-commenter'), 'read', self::PAGE_SLUG . '-people', array($this, 'render_page'));
            add_submenu_page(self::PAGE_SLUG, __('Account', 'simple-commenter'), __('Account', 'simple-commenter'), 'read', self::PAGE_SLUG . '-account', array($this, 'render_page'));
        }
    }

    /**
     * Settings / Docs links on the Plugins list row
     */
    public function plugin_action_links($links) {
        $settings = '<a href="' . esc_url(admin_url('admin.php?page=' . self::PAGE_SLUG)) . '">' . esc_html__('Settings', 'simple-commenter') . '</a>';
        $docs = '<a href="https://www.simplecommenter.com/docs/installation/wordpress" target="_blank" rel="noopener">' . esc_html__('Docs', 'simple-commenter') . '</a>';
        array_unshift($links, $settings, $docs);
        return $links;
    }

    /**
     * Admin-bar item: "Feedback · N" when there is unseen feedback
     */
    public function add_admin_bar_item($wp_admin_bar) {
        if (!is_admin() || !$this->is_ready()) {
            return;
        }
        $count = $this->get_unseen_count(get_current_user_id());
        if ($count <= 0) {
            return;
        }
        $wp_admin_bar->add_node(array(
            'id' => 'simco-feedback',
            'title' => '<span class="ab-icon dashicons dashicons-admin-comments" style="margin-top:2px"></span>' . esc_html(sprintf(
                /* translators: %d: number of unseen comments */
                __('Feedback · %d', 'simple-commenter'),
                $count
            )),
            'href' => admin_url('admin.php?page=' . self::PAGE_SLUG),
        ));
    }

    /**
     * Admin notice while the API refuses this site's token. The plugin's own
     * pages show the sign-in form instead.
     */
    public function render_dead_token_notice() {
        if (!$this->api->is_token_dead() || !$this->settings->current_user_can_manage()) {
            return;
        }
        $screen = function_exists('get_current_screen') ? get_current_screen() : null;
        if ($screen && strpos($screen->id, self::PAGE_SLUG) !== false) {
            return;
        }
        printf(
            '<div class="notice notice-error"><p>%s <a href="%s">%s</a></p></div>',
            esc_html__('Simple Commenter no longer accepts this site\'s connection, so feedback and settings cannot load in WordPress.', 'simple-commenter'),
            esc_url(admin_url('admin.php?page=' . self::PAGE_SLUG)),
            esc_html__('Sign in again to reconnect', 'simple-commenter')
        );
    }

    /**
     * WordPress dashboard widget: status counts + latest three comments
     */
    public function add_dashboard_widget() {
        if (!$this->is_ready()) {
            return;
        }
        wp_add_dashboard_widget('simco_feedback', __('Feedback', 'simple-commenter'), array($this, 'render_dashboard_widget'));
    }

    public function render_dashboard_widget() {
        $recent = $this->get_recent_feedback();
        if ($recent === null) {
            echo '<p>' . esc_html__('Could not reach Simple Commenter right now.', 'simple-commenter') . '</p>';
            return;
        }
        $statuses = $recent['statuses'];
        $counts = $recent['statusCounts'];
        $comments = $recent['latest'];
        $unseen = $this->get_unseen_count(get_current_user_id());
        $inbox_url = admin_url('admin.php?page=' . self::PAGE_SLUG);
        ?>
        <div class="sc-dashwidget">
            <div class="sc-dashwidget-counts">
                <?php foreach ($statuses as $st): ?>
                    <span class="sc-dashwidget-count"><span class="sc-dot" style="background:<?php echo esc_attr($st['dot']); ?>"></span><?php echo esc_html($st['label']); ?> <b><?php echo intval(isset($counts[$st['key']]) ? $counts[$st['key']] : 0); ?></b></span>
                <?php endforeach; ?>
            </div>
            <div class="sc-dashwidget-list">
                <?php foreach ($comments as $c):
                    $st = null;
                    foreach ($statuses as $s) { if ($s['key'] === $c['status']) { $st = $s; } }
                ?>
                    <a class="sc-dashwidget-row" href="<?php echo esc_url($inbox_url); ?>">
                        <span class="sc-mono">#<?php echo intval($c['commentNumber']); ?></span>
                        <span class="sc-dashwidget-text"><?php echo esc_html(wp_strip_all_tags($c['text'])); ?></span>
                        <?php if ($st): ?><span class="sc-dashwidget-status" style="color:<?php echo esc_attr($st['text']); ?>;background:<?php echo esc_attr($st['bg']); ?>"><span class="sc-dot" style="background:<?php echo esc_attr($st['dot']); ?>"></span><?php echo esc_html($st['label']); ?></span><?php endif; ?>
                    </a>
                <?php endforeach; ?>
            </div>
            <div class="sc-dashwidget-foot">
                <a href="<?php echo esc_url($inbox_url); ?>"><?php esc_html_e('Open feedback inbox', 'simple-commenter'); ?></a>
                <span><?php echo esc_html(sprintf(
                    /* translators: %d: number of unseen comments */
                    _n('%d new since your last visit', '%d new since your last visit', $unseen, 'simple-commenter'),
                    $unseen
                )); ?></span>
            </div>
        </div>
        <?php
    }

    /**
     * Count this user's unseen comments among the site's latest 50
     *
     * @param int $user_id WordPress user ID
     * @return int
     */
    private function get_unseen_count($user_id) {
        if (!$this->is_ready()) {
            return 0;
        }
        $recent = $this->get_recent_feedback();
        if ($recent === null) {
            return 0;
        }
        $seen_at = $this->settings->get_seen_at($user_id);
        $count = 0;
        foreach ($recent['dates'] as $date) {
            if (strtotime($date) > $seen_at) {
                $count++;
            }
        }
        return $count;
    }

    /**
     * Whose view of the feedback the current user gets
     *
     * Every signed-in WordPress user can open the inbox. The ones who do not
     * manage the plugin read what a client reads: no team-only comments, and no
     * Dev brief or console errors on the others.
     *
     * @return array Filter for the API, empty for people who manage the plugin
     */
    private function audience_filter() {
        return $this->settings->current_user_can_manage() ? array() : array('audience' => 'client');
    }

    /**
     * The site's latest feedback, shared by every WordPress user (cached 5 minutes)
     *
     * One request serves each user's admin-bar count and the dashboard widget,
     * instead of one request per user plus one per dashboard view. People who
     * do not manage the plugin share a copy of their own. Comment updates from
     * the inbox clear both.
     *
     * @return array|null statuses, statusCounts, latest (3 comments) and dates (50), or null when unreachable
     */
    private function get_recent_feedback() {
        $domain_id = $this->settings->get_domain_id();
        $audience = $this->audience_filter();
        $cache = $audience ? self::CLIENT_FEEDBACK_CACHE : self::RECENT_FEEDBACK_CACHE;
        $cached = get_transient($cache);
        if (is_array($cached) && isset($cached['domainId']) && $cached['domainId'] === $domain_id) {
            return empty($cached['unavailable']) ? $cached : null;
        }
        $result = $this->api->get_comments($domain_id, '', 50, 0, $audience);
        if (isset($result['error'])) {
            // Held briefly, so an outage does not add a request to every admin page view
            set_transient($cache, array('domainId' => $domain_id, 'unavailable' => true), MINUTE_IN_SECONDS);
            return null;
        }
        $comments = isset($result['comments']) && is_array($result['comments']) ? array_values($result['comments']) : array();
        $recent = array(
            'domainId' => $domain_id,
            'statuses' => isset($result['statuses']) ? $result['statuses'] : array(),
            'statusCounts' => isset($result['statusCounts']) ? $result['statusCounts'] : array(),
            'latest' => array(),
            'dates' => array(),
        );
        foreach ($comments as $index => $c) {
            if ($index < 3) {
                $recent['latest'][] = array(
                    'commentNumber' => isset($c['commentNumber']) ? $c['commentNumber'] : 0,
                    'text' => isset($c['text']) ? $c['text'] : '',
                    'status' => isset($c['status']) ? $c['status'] : '',
                );
            }
            if (!empty($c['date'])) {
                $recent['dates'][] = $c['date'];
            }
        }
        set_transient($cache, $recent, 5 * MINUTE_IN_SECONDS);
        return $recent;
    }

    /**
     * Which plugin page the current admin screen shows
     */
    private function current_page_key() {
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only routing
        $slug = isset($_GET['page']) ? sanitize_key(wp_unslash($_GET['page'])) : self::PAGE_SLUG;
        $key = str_replace(self::PAGE_SLUG . '-', '', $slug);
        if ($slug === self::PAGE_SLUG) {
            $key = 'feedback';
        }
        if (!$this->is_ready()) {
            return 'setup';
        }
        if (!in_array($key, array('feedback', 'widget', 'access', 'people', 'account'), true)) {
            $key = 'feedback';
        }
        if ($key !== 'feedback' && !$this->settings->current_user_can_manage()) {
            $key = 'feedback';
        }
        return $key;
    }

    /**
     * Enqueue admin assets on plugin pages (and the dashboard widget styles)
     */
    public function enqueue_assets($hook) {
        if ($hook === 'index.php') {
            wp_enqueue_style('simco-admin', SIMCO_PLUGIN_URL . 'assets/css/admin.css', array(), SIMCO_VERSION);
            return;
        }
        if (strpos($hook, self::PAGE_SLUG) === false) {
            return;
        }

        // Fonts: Poppins, Libre Baskerville, JetBrains Mono (the dashboard's type)
        wp_enqueue_style(
            'simco-fonts',
            'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&family=Libre+Baskerville:ital@0;1&family=JetBrains+Mono:wght@400;500&display=swap',
            array(),
            null // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion -- Google Fonts URL is versionless
        );
        // Version by file time so browsers never serve a stale bundle after an update
        $css_ver = SIMCO_VERSION . '.' . (int) @filemtime(SIMCO_PLUGIN_DIR . 'assets/css/admin.css');
        $js_ver = SIMCO_VERSION . '.' . (int) @filemtime(SIMCO_PLUGIN_DIR . 'assets/js/admin.js');
        wp_enqueue_style('simco-admin', SIMCO_PLUGIN_URL . 'assets/css/admin.css', array(), $css_ver);
        wp_enqueue_script('simco-admin', SIMCO_PLUGIN_URL . 'assets/js/admin.js', array('wp-element'), $js_ver, true);

        wp_localize_script('simco-admin', 'simcoAdmin', $this->build_app_config());
    }

    /**
     * Everything the React app needs at boot
     */
    private function build_app_config() {
        $connected = $this->settings->is_connected();
        $account = $this->settings->get_account_info();

        // Plan and seat usage come from /external/account; refresh at most every 10 minutes
        if ($connected && !get_transient('simco_account_refreshed')) {
            set_transient('simco_account_refreshed', true, 10 * MINUTE_IN_SECONDS);
            $fresh = $this->api->get_account_info();
            if (!isset($fresh['error']) && !empty($fresh['email'])) {
                update_option('simco_account_info', $fresh);
                $account = $fresh;
            }
        }
        $trial = $this->settings->get_trial_info();
        $project_id = $this->settings->get_project_id();
        $can_manage = $this->settings->current_user_can_manage();
        $access_refresh_error = '';
        // Access changes must use current cloud policy, even before the next frontend sync runs.
        if ($connected && $can_manage && $this->current_page_key() === 'access' && $this->settings->get_domain_id()) {
            $fresh_settings = $this->api->get_domain_settings($this->settings->get_domain_id());
            if (!isset($fresh_settings['error']) && isset($fresh_settings['conditionalLoading'], $fresh_settings['tokenAccess']) && is_bool($fresh_settings['conditionalLoading']) && is_bool($fresh_settings['tokenAccess'])) {
                $this->settings->save_domain($this->settings->get_domain_id(), $project_id, $fresh_settings);
            } else {
                $access_refresh_error = 'Could not refresh the project settings. The choices below show the last saved settings. Choose Use project visibility to check the latest settings again before removing the WordPress restriction.';
            }
        }
        $domain_settings = $this->settings->get_domain_settings();

        $wp_user = wp_get_current_user();
        $wp_user_is_admin = current_user_can('administrator');
        $current_page_url = admin_url('admin.php?page=' . self::PAGE_SLUG);

        global $wp_roles;
        $all_roles = array();
        if ($wp_roles) {
            foreach ($wp_roles->roles as $slug => $info) {
                $all_roles[] = array('slug' => $slug, 'name' => translate_user_role(isset($info['name']) ? $info['name'] : $slug));
            }
        }

        $site_host = wp_parse_url(get_site_url(), PHP_URL_HOST);
        $project_domain = isset($domain_settings['domain']) ? $domain_settings['domain'] : '';
        $norm = function ($h) { return preg_replace('/^www\./', '', strtolower((string) $h)); };

        return array(
            'ajaxUrl' => admin_url('admin-ajax.php'),
            'nonce' => wp_create_nonce('simco_admin_nonce'),
            'version' => SIMCO_VERSION,
            'page' => $this->current_page_key(),
            'pageUrls' => array(
                'feedback' => $current_page_url,
                'setup' => $current_page_url,
                'widget' => admin_url('admin.php?page=' . self::PAGE_SLUG . '-widget'),
                'access' => admin_url('admin.php?page=' . self::PAGE_SLUG . '-access'),
                'people' => admin_url('admin.php?page=' . self::PAGE_SLUG . '-people'),
                'account' => admin_url('admin.php?page=' . self::PAGE_SLUG . '-account'),
            ),
            'assets' => array(
                'logo' => SIMCO_PLUGIN_URL . 'assets/img/SC_Small.svg',
                'wordmark' => SIMCO_PLUGIN_URL . 'assets/img/SimpleCommenter.svg',
                'wordpress' => SIMCO_PLUGIN_URL . 'assets/img/wordpress.svg',
            ),
            'connected' => $connected,
            'tokenDead' => $this->api->is_token_dead(),
            'hasProject' => !empty($project_id),
            'canManage' => $can_manage,
            'isAdmin' => $wp_user_is_admin,
            'onboardingPending' => $connected && $can_manage && !empty($project_id) && $this->settings->is_onboarding_pending(),
            'site' => array(
                'name' => get_bloginfo('name'),
                'url' => get_site_url(),
                'host' => $site_host,
            ),
            'wpUser' => array(
                'id' => $wp_user->ID,
                'name' => $wp_user->display_name,
                'email' => $wp_user->user_email,
                'role' => !empty($wp_user->roles) ? $wp_user->roles[0] : 'subscriber',
                'isAdmin' => $wp_user_is_admin,
                'isSynced' => (bool) get_transient('simco_synced_user_' . $wp_user->ID),
                'ownerVerified' => (bool) get_user_meta($wp_user->ID, 'simco_owner_verified', true),
                'seenAt' => $this->settings->get_seen_at($wp_user->ID),
            ),
            'account' => $account ? array(
                'email' => isset($account['email']) ? $account['email'] : '',
                'company' => isset($account['company']) ? $account['company'] : '',
                'tier' => isset($account['tier']) ? strtolower($account['tier']) : '',
                'plan' => isset($account['plan']) ? $account['plan'] : null,
                'usage' => isset($account['usage']) ? $account['usage'] : null,
                'createdAt' => isset($account['createdAt']) ? $account['createdAt'] : '',
            ) : null,
            'trial' => $trial,
            'project' => !empty($project_id) ? array(
                'id' => $this->settings->get_domain_id(),
                'projectId' => $project_id,
                'name' => isset($domain_settings['projectName']) ? $domain_settings['projectName'] : $project_id,
                'domain' => $project_domain,
                'publicKey' => isset($domain_settings['publicKey']) ? $domain_settings['publicKey'] : '',
                'active' => !isset($domain_settings['active']) || $domain_settings['active'],
                'domainMatches' => empty($project_domain) || $norm($project_domain) === $norm($site_host),
            ) : null,
            // Widget page: theme, design, position, features, notifications
            'widget' => array(
                'active' => !isset($domain_settings['active']) || $domain_settings['active'],
                'theme' => isset($domain_settings['theme']) && is_array($domain_settings['theme']) ? $domain_settings['theme'] : array(),
                'modeboxVersion' => isset($domain_settings['theme']['modeboxVersion']) ? $domain_settings['theme']['modeboxVersion'] : (isset($domain_settings['modeboxVersion']) ? $domain_settings['modeboxVersion'] : 'pill'),
                'modalPosition' => isset($domain_settings['theme']['modalPosition']) ? $domain_settings['theme']['modalPosition'] : (isset($domain_settings['modalPosition']) ? $domain_settings['modalPosition'] : ''),
                'modalAlign' => isset($domain_settings['theme']['modalAlign']) ? intval($domain_settings['theme']['modalAlign']) : (isset($domain_settings['modalAlign']) ? intval($domain_settings['modalAlign']) : 0),
                'drawing' => !isset($domain_settings['drawing']) || $domain_settings['drawing'],
                'screenshots' => !isset($domain_settings['screenshots']) || $domain_settings['screenshots'],
                'uploads' => !isset($domain_settings['uploads']) || $domain_settings['uploads'],
                'textHighlights' => !isset($domain_settings['textHighlights']) || $domain_settings['textHighlights'],
                'commentTitle' => !empty($domain_settings['commentTitle']),
                'metaData' => !isset($domain_settings['metaData']) || $domain_settings['metaData'],
                'minimized' => !empty($domain_settings['minimized']),
                'emailNotifications' => !empty($domain_settings['emailNotifications']),
                'emailFrequency' => isset($domain_settings['emailFrequency']) ? $domain_settings['emailFrequency'] : 'daily',
                'notifyOnOwnComments' => !empty($domain_settings['notifyOnOwnComments']),
                'recipientEmail' => isset($domain_settings['recipientEmail']) ? $domain_settings['recipientEmail'] : '',
            ),
            'access' => array(
                'visibility' => $this->settings->get_visibility_mode(),
                'projectVisibility' => $access_refresh_error ? null : (!empty($domain_settings['conditionalLoading']) ? 'link' : 'everyone'),
                'refreshError' => $access_refresh_error,
                'roles' => $this->settings->get_enabled_roles(),
                'commentMode' => $this->settings->get_comment_mode(),
                'regMode' => isset($domain_settings['clientAccess']) ? $domain_settings['clientAccess'] : 'open',
                'manageRoles' => $this->settings->get_admin_roles(),
                'allRoles' => $all_roles,
            ),
            'jsApi' => $this->js_api_state(),
            'sync' => array(
                'autoSync' => $this->settings->get_auto_sync_clients(),
                'lastSyncAt' => (int) get_option('simco_last_sync_at', 0),
            ),
            'googleAuthUrl' => $this->api->get_google_auth_url($current_page_url, 'login'),
            'googleRegisterUrl' => $this->api->get_google_auth_url($current_page_url, 'register'),
            'signupOperationId' => wp_generate_uuid4(),
            'dashboardUrl' => 'https://www.simplecommenter.com',
            'docsUrl' => 'https://www.simplecommenter.com/docs/installation/wordpress',
            'supportUrl' => 'https://www.simplecommenter.com/support',
            'freeToolUrl' => 'https://www.simplecommenter.com/tools/free-website-feedback-tool',
            // Every account's email address: only for people who manage the plugin
            'wpUsers' => $can_manage ? $this->get_wordpress_users() : array(),
        );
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
                'roles' => !empty($user_obj->roles) ? array_values($user_obj->roles) : array(),
            );
        }

        return $wp_users;
    }

    /**
     * Render admin page: the app shell (React mounts into it)
     */
    public function render_page() {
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
     */
    private function verify_ajax_admin() {
        $this->verify_ajax_read();

        if (!$this->settings->current_user_can_manage()) {
            wp_send_json_error(array('message' => 'Permission denied. You need management permissions.'));
            exit;
        }
    }

    /**
     * Verify AJAX request (legacy alias - uses admin verification)
     */
    private function verify_ajax() {
        $this->verify_ajax_admin();
    }

    /**
     * Validate a submitted address, returning '' when it is not usable.
     *
     * sanitize_email() strips rather than reports: "chad@bybrim well.com"
     * comes back as "chad@bybrimwell.com", a different person, and an address
     * with no dot comes back empty, which the caller reported as the
     * misleading "Email is required". Anything sanitizing changed is a typo
     * the person needs to see.
     *
     * @param string $raw_email Unslashed, trimmed address as submitted
     * @return string Valid address, or '' when it must be rejected
     */
    private function validated_email($raw_email) {
        if ('' === $raw_email) {
            return '';
        }

        $sanitized = sanitize_email($raw_email);

        if ('' === $sanitized || !is_email($sanitized)) {
            return '';
        }

        if (strtolower($sanitized) !== strtolower($raw_email)) {
            return '';
        }

        return $sanitized;
    }

    /**
     * Role facts for the current WordPress user, used by dashboard login and sync
     */
    private function current_user_role_facts() {
        $current_user = wp_get_current_user();
        return array(
            'user' => $current_user,
            'wp_role' => !empty($current_user->roles) ? $current_user->roles[0] : 'subscriber',
            'is_wp_admin' => current_user_can('administrator'),
            'has_manage_permission' => $this->settings->current_user_can_manage(),
        );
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

        $this->settings->save_connection($result['token'], $result['account']);

        wp_send_json_success(array(
            'account' => $result['account'],
            'domains' => isset($result['domains']) ? $result['domains'] : array(),
        ));
    }

    /**
     * AJAX: Register new account (password)
     */
    public function ajax_register() {
        $this->verify_ajax();
        $signup_region = $this->signup_region_from_request();
        $signup_operation = $this->signup_operation_from_request();

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $email = isset( $_POST['email'] ) ? sanitize_email( wp_unslash( $_POST['email'] ) ) : '';
        // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Password must not be sanitized
        $password = isset( $_POST['password'] ) ? wp_unslash( $_POST['password'] ) : '';
        $company = isset( $_POST['company'] ) ? sanitize_text_field( wp_unslash( $_POST['company'] ) ) : '';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($email) || empty($password) || empty($company)) {
            wp_send_json_error(array('message' => 'All fields are required'));
        }

        $result = $this->api->register($email, $password, $company, get_site_url(), $signup_region, $signup_operation);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        $this->settings->save_connection($result['token'], $result['account']);
        $this->save_registered_domain($result);
        $this->settings->arm_onboarding();

        wp_send_json_success(array(
            'account' => $result['account'],
            'domain' => isset($result['domain']) ? $result['domain'] : null,
        ));
    }

    /** Legacy plugin requests retain EU, while an explicit invalid choice must not silently change home. */
    private function signup_region_from_request() {
        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Called only after verify_ajax().
        $region = isset($_POST['signupRegionId']) ? wp_unslash($_POST['signupRegionId']) : 'eu';
        if (!is_string($region) || !in_array($region, array('eu', 'us', 'au'), true)) {
            wp_send_json_error(array('message' => 'Choose a valid workspace region.'));
        }
        return $region;
    }

    /** An omitted operation retains the API's legacy retry contract; explicit IDs must match its bounded syntax. */
    private function signup_operation_from_request() {
        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Called only after verify_ajax().
        $operation = isset($_POST['signupOperationId']) ? wp_unslash($_POST['signupOperationId']) : null;
        if ($operation !== null && (!is_string($operation) || !preg_match('/^[a-zA-Z0-9_-]{16,80}$/D', $operation))) {
            wp_send_json_error(array('message' => 'Reload this signup form before continuing.'));
        }
        return $operation;
    }

    /** Proxy public capabilities through authenticated WordPress AJAX without changing an account or sending a token. */
    public function ajax_get_signup_regions() {
        $this->verify_ajax();
        $result = $this->api->get_signup_regions();
        if (isset($result['error'])) {
            wp_send_json_error(array('message' => 'Workspace regions could not be checked.', 'code' => isset($result['code']) ? intval($result['code']) : 0));
        }
        wp_send_json_success($result);
    }

    /**
     * Persist the auto-created first project after registration
     */
    private function save_registered_domain($result) {
        if (isset($result['domain']) && $result['domain']) {
            $domain = $result['domain'];
            $this->settings->save_domain($domain['id'], $domain['projectId'], array(
                'projectName' => isset($domain['projectName']) ? $domain['projectName'] : '',
                'domain' => isset($domain['domain']) ? $domain['domain'] : '',
                'publicKey' => isset($domain['publicKey']) ? $domain['publicKey'] : '',
                'active' => true,
            ));
        }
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
     * AJAX: Select domain (or clear it when both ids are empty)
     */
    public function ajax_select_domain() {
        $this->verify_ajax();

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $domain_id = isset( $_POST['domainId'] ) ? sanitize_text_field( wp_unslash( $_POST['domainId'] ) ) : '';
        $project_id = isset( $_POST['projectId'] ) ? sanitize_text_field( wp_unslash( $_POST['projectId'] ) ) : '';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($domain_id) && empty($project_id)) {
            $this->settings->clear_domain();
            wp_send_json_success(array('cleared' => true));
            return;
        }

        if (empty($domain_id) || empty($project_id)) {
            wp_send_json_error(array('message' => 'Domain ID and Project ID are required'));
        }

        $settings = $this->api->get_domain_settings($domain_id);

        if (isset($settings['error'])) {
            wp_send_json_error(array('message' => $settings['error']));
        }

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
     * AJAX: Save project settings (passthrough to the domain settings API)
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

        $settings = $this->sanitize_settings_array($settings);

        $result = $this->api->update_domain_settings($domain_id, $settings);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        if (isset($result['settings'])) {
            $this->settings->save_domain($domain_id, $this->settings->get_project_id(), $result['settings']);
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Disconnect
     */
    public function ajax_disconnect() {
        $this->verify_ajax();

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

        $settings_changed = false;
        $domain_id = $this->settings->get_domain_id();
        if (!empty($domain_id)) {
            $fresh_settings = $this->api->get_domain_settings($domain_id);
            if (!isset($fresh_settings['error'])) {
                $old_settings = $this->settings->get_domain_settings();
                // phpcs:ignore WordPress.PHP.StrictComparisons.LooseComparison -- Intentional loose comparison for settings arrays
                if ($old_settings != $fresh_settings) {
                    $this->settings->save_domain($domain_id, $this->settings->get_project_id(), $fresh_settings);
                    $settings_changed = true;
                }
            }
        }

        $response = $result;
        $response['settingsChanged'] = $settings_changed;

        wp_send_json_success($response);
    }

    /**
     * AJAX: Magic-login link into the dashboard for the current WordPress user
     */
    public function ajax_get_login_link() {
        $this->verify_ajax_read();

        $facts = $this->current_user_role_facts();
        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No project selected'));
            return;
        }

        // Optional dashboard destination after magic login (whitelisted paths only)
        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax_read()
        $redirect = isset( $_POST['redirect'] ) ? sanitize_text_field( wp_unslash( $_POST['redirect'] ) ) : '';
        if (!in_array($redirect, array('/app/members', '/app/pricing', '/app/upgrade'), true)) {
            $redirect = null;
        }

        $result = $this->api->get_wp_login_link(
            $facts['user']->user_email,
            $facts['user']->display_name,
            $facts['wp_role'],
            $facts['is_wp_admin'],
            $facts['has_manage_permission'],
            $domain_id,
            $redirect,
            $facts['user']->ID
        );

        if (isset($result['error'])) {
            $message = $result['error'];
            if (isset($result['api_code']) && $result['api_code'] === 'MEMBER_LIMIT_REACHED') {
                $message = 'Team member limit reached. Please ask the account owner to upgrade or remove an existing member.';
            }
            wp_send_json_error(array('message' => $message));
            return;
        }

        // An owner confirmation that no longer counts on this site gives its button back
        if (isset($result['role']) && $result['role'] !== 'owner') {
            delete_user_meta($facts['user']->ID, 'simco_owner_verified');
            delete_user_meta($facts['user']->ID, 'simco_owner_verified_at');
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Start the owner-verification consent flow
     */
    public function ajax_start_owner_verify() {
        $this->verify_ajax_admin();

        $current_user = wp_get_current_user();
        $return_url = admin_url('admin.php?page=' . self::PAGE_SLUG . '-account');

        $result = $this->api->start_owner_verify($current_user->ID, $return_url);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
            return;
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Poll for completion of the owner-verification flow
     */
    public function ajax_check_owner_verify() {
        $this->verify_ajax_admin();

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax_admin()
        $code = isset($_POST['code']) ? sanitize_text_field(wp_unslash($_POST['code'])) : '';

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

        wp_send_json_success(array('confirmed' => $confirmed));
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
        $registered = isset( $_POST['registered'] ) && 'true' === $_POST['registered'];
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($token)) {
            wp_send_json_error(array('message' => 'Token is required'));
        }

        $account = json_decode($account_json, true);

        if (json_last_error() !== JSON_ERROR_NONE || !$account) {
            wp_send_json_error(array('message' => 'Invalid account data'));
        }

        $account = $this->sanitize_account_data($account);
        $this->settings->save_connection($token, $account);

        if (isset($account['domain']) && $account['domain']) {
            $this->save_registered_domain(array('domain' => $account['domain']));
            if ($registered) {
                $this->settings->arm_onboarding();
            }
        }

        wp_send_json_success(array('account' => $account));
    }

    /**
     * AJAX: Save the v2 Access model (who sees the widget, who can comment)
     */
    public function ajax_save_access() {
        $this->verify_ajax();

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $visibility = isset( $_POST['visibility'] ) ? sanitize_key( wp_unslash( $_POST['visibility'] ) ) : '';
        $comment_mode = isset( $_POST['commentMode'] ) ? sanitize_key( wp_unslash( $_POST['commentMode'] ) ) : '';
        $reg_mode = isset( $_POST['regMode'] ) ? sanitize_key( wp_unslash( $_POST['regMode'] ) ) : '';
        // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- JSON decoded below
        $roles_json = isset( $_POST['roles'] ) ? wp_unslash( $_POST['roles'] ) : null;
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        $domain_updates = array();
        $adopt_project_visibility = ($visibility === 'project');
        $leaving_wordpress_identity = false;

        if ($adopt_project_visibility && ($comment_mode !== '' || $reg_mode !== '' || $roles_json !== null)) {
            wp_send_json_error(array('message' => 'Apply project visibility separately from other access changes.'));
        }

        if ($visibility !== '') {
            if (!in_array($visibility, array('everyone', 'link', 'wp', 'project'), true)) {
                wp_send_json_error(array('message' => 'Invalid visibility'));
            }
            if (!$adopt_project_visibility) {
                $domain_updates['conditionalLoading'] = ($visibility === 'link');
            }
            // Leaving automatic WordPress identity changes the local login method, not the cloud requirement.
            if (!$adopt_project_visibility && $visibility !== 'wp' && $this->settings->get_comment_mode() === 'wpauto' && $comment_mode === '') {
                $leaving_wordpress_identity = true;
            }
        }

        if ($comment_mode !== '') {
            if (!in_array($comment_mode, array('guest', 'signedin', 'wpauto'), true)) {
                wp_send_json_error(array('message' => 'Invalid comment mode'));
            }
            $domain_updates['tokenAccess'] = ($comment_mode !== 'guest');
        }

        if ($reg_mode !== '') {
            // "closed" is the 2.0.x name for invite-only; the API only accepts "invite".
            if ($reg_mode === 'closed') {
                $reg_mode = 'invite';
            }
            if (!in_array($reg_mode, array('open', 'invite', 'request'), true)) {
                wp_send_json_error(array('message' => 'Invalid registration mode'));
            }
            $domain_updates['clientAccess'] = $reg_mode;
        }

        if ($roles_json !== null) {
            $roles = json_decode($roles_json, true);
            if (json_last_error() !== JSON_ERROR_NONE || !is_array($roles)) {
                wp_send_json_error(array('message' => 'Invalid roles format'));
            }
            $roles = array_map('sanitize_key', $roles);
        }

        $domain_id = $this->settings->get_domain_id();
        if ($adopt_project_visibility) {
            if (empty($domain_id)) {
                wp_send_json_error(array('message' => 'Connect a project before using its visibility settings.'));
            }
            // Adopting the project policy must never write a cached visibility choice back to the cloud.
            $fresh_settings = $this->api->get_domain_settings($domain_id);
            if (isset($fresh_settings['error']) || !isset($fresh_settings['conditionalLoading'], $fresh_settings['tokenAccess']) || !is_bool($fresh_settings['conditionalLoading']) || !is_bool($fresh_settings['tokenAccess'])) {
                wp_send_json_error(array('message' => 'Could not refresh project visibility. Your WordPress restriction has not changed. Please try again.'));
            }
            $this->settings->save_domain($domain_id, $this->settings->get_project_id(), $fresh_settings);
            $this->settings->save_comment_mode(!empty($fresh_settings['tokenAccess']) ? 'signedin' : 'guest');
        }
        if (!empty($domain_updates) && !empty($domain_id)) {
            $result = $this->api->update_domain_settings($domain_id, $domain_updates);
            if (isset($result['error'])) {
                wp_send_json_error(array('message' => $result['error']));
            }
            $saved_settings = isset($result['settings'])
                ? $result['settings']
                : array_merge($this->settings->get_domain_settings(), $domain_updates);
            $this->settings->save_domain($domain_id, $this->settings->get_project_id(), $saved_settings);
        }

        // Keep local injection restrictions unchanged when the matching cloud save fails.
        if ($visibility !== '') {
            $this->settings->save_wp_users_only($visibility === 'wp');
        }
        if ($leaving_wordpress_identity) {
            $saved_settings = $this->settings->get_domain_settings();
            $this->settings->save_comment_mode(!empty($saved_settings['tokenAccess']) ? 'signedin' : 'guest');
        }
        if ($comment_mode !== '') {
            $this->settings->save_comment_mode($comment_mode);
            if ($comment_mode === 'wpauto') {
                $this->ensure_js_api_identity();
            }
        }
        if ($roles_json !== null) {
            $this->settings->save_enabled_roles($roles);
        }

        $saved_settings = $this->settings->get_domain_settings();
        wp_send_json_success(array(
            'visibility' => $this->settings->get_visibility_mode(),
            'projectVisibility' => !empty($saved_settings['conditionalLoading']) ? 'link' : 'everyone',
            'commentMode' => $this->settings->get_comment_mode(),
            'regMode' => isset($saved_settings['clientAccess']) ? $saved_settings['clientAccess'] : 'open',
            'roles' => $this->settings->get_enabled_roles(),
            'jsApi' => $this->js_api_state(),
        ));
    }

    /**
     * Enable JS API identity on the bound project and store its secret locally.
     *
     * @return bool True when identity is ready
     */
    private function ensure_js_api_identity() {
        $domain_id = $this->settings->get_domain_id();
        if (empty($domain_id)) {
            return false;
        }
        $result = $this->api->enable_js_api($domain_id);
        if (isset($result['error'])) {
            $code = isset($result['code']) ? $result['code'] : 0;
            if ($code === 'trial_expired') {
                $reason = 'Automatic sign-in needs a paid plan. WordPress users get a client token instead until you upgrade.';
            } elseif (in_array($code, array(404, 405), true)) {
                // The identity endpoint is newer than the API this site talks to
                $reason = 'Automatic sign-in is not available on the Simple Commenter API yet. WordPress users get a client token instead, which still signs them in with their name.';
            } else {
                $reason = $result['error'];
            }
            $this->settings->save_js_api_reason($reason);
            return false;
        }
        $this->settings->save_js_api($result);
        return $this->settings->has_js_api_identity();
    }

    /**
     * What the Access page shows about identity sign-in
     */
    private function js_api_state() {
        // Self-heal: if automatic sign-in is wanted but not enabled yet (for
        // example the API did not support it when it was chosen), retry
        // quietly, at most once every five minutes.
        if ($this->settings->get_comment_mode() === 'wpauto'
            && !$this->settings->has_js_api_identity()
            && !get_transient('simco_js_api_retry')) {
            set_transient('simco_js_api_retry', true, 5 * MINUTE_IN_SECONDS);
            $this->ensure_js_api_identity();
        }
        $js = $this->settings->get_js_api();
        return array(
            'enabled' => $this->settings->has_js_api_identity(),
            'reason' => isset($js['reason']) ? $js['reason'] : '',
        );
    }

    /**
     * AJAX: Save enabled WordPress roles (legacy endpoint, kept for compatibility)
     */
    public function ajax_save_roles() {
        $this->verify_ajax();

        // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Nonce verified in verify_ajax(), JSON decoded below
        $roles_json = isset( $_POST['roles'] ) ? wp_unslash( $_POST['roles'] ) : '[]';
        $roles = json_decode( $roles_json, true );

        if (json_last_error() !== JSON_ERROR_NONE || !is_array($roles)) {
            wp_send_json_error(array('message' => 'Invalid roles format'));
        }

        $sanitized_roles = array_map('sanitize_key', $roles);
        $this->settings->save_enabled_roles($sanitized_roles);

        wp_send_json_success(array('roles' => $sanitized_roles));
    }

    /**
     * AJAX: Get team members
     */
    public function ajax_get_members() {
        $this->verify_ajax();

        $domain_id = $this->settings->get_domain_id();
        $result = !empty($domain_id)
            ? $this->api->get_members_for_domain($domain_id)
            : $this->api->get_members();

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
        $raw_email = isset( $_POST['email'] ) ? trim( wp_unslash( $_POST['email'] ) ) : '';
        $name = isset( $_POST['name'] ) ? sanitize_text_field( wp_unslash( $_POST['name'] ) ) : '';
        $role = isset( $_POST['role'] ) ? sanitize_text_field( wp_unslash( $_POST['role'] ) ) : 'team';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        $email = $this->validated_email($raw_email);

        if ('' === $email) {
            wp_send_json_error(array('message' => 'Please enter a valid email address'));
            return;
        }

        $result = $this->api->add_member($email, $name, $role);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Put a team member on this project, or take them off it
     */
    public function ajax_assign_member() {
        $this->verify_ajax();

        $domain_id = $this->settings->get_domain_id();
        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $member_id = isset( $_POST['memberId'] ) ? sanitize_text_field( wp_unslash( $_POST['memberId'] ) ) : '';
        $assigned = isset( $_POST['assigned'] ) && 'true' === $_POST['assigned'];
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($domain_id) || empty($member_id)) {
            wp_send_json_error(array('message' => 'Project and member are required'));
            return;
        }

        $result = $this->api->assign_member($member_id, $domain_id, $assigned);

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
     * AJAX: WordPress users suggested for the team on this project
     */
    public function ajax_get_member_suggestions() {
        $this->verify_ajax();

        $result = $this->api->get_member_suggestions($this->settings->get_domain_id());

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Give a suggested person a seat as Admin or Team Lead
     */
    public function ajax_approve_member_suggestion() {
        $this->verify_ajax();

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $suggestion_id = isset( $_POST['id'] ) ? sanitize_text_field( wp_unslash( $_POST['id'] ) ) : '';
        $role = isset( $_POST['role'] ) ? sanitize_text_field( wp_unslash( $_POST['role'] ) ) : 'team';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($suggestion_id)) {
            wp_send_json_error(array('message' => 'Suggestion ID is required'));
            return;
        }

        if (!in_array($role, array('user', 'team'), true)) {
            wp_send_json_error(array('message' => 'Invalid role'));
            return;
        }

        $result = $this->api->approve_member_suggestion($suggestion_id, $role);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Keep a suggested person as a client
     */
    public function ajax_dismiss_member_suggestion() {
        $this->verify_ajax();

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $suggestion_id = isset( $_POST['id'] ) ? sanitize_text_field( wp_unslash( $_POST['id'] ) ) : '';

        if (empty($suggestion_id)) {
            wp_send_json_error(array('message' => 'Suggestion ID is required'));
            return;
        }

        $result = $this->api->dismiss_member_suggestion($suggestion_id);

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
        $raw_email = isset( $_POST['email'] ) ? trim( wp_unslash( $_POST['email'] ) ) : '';
        $name = isset( $_POST['name'] ) ? sanitize_text_field( wp_unslash( $_POST['name'] ) ) : '';
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        $email = $this->validated_email($raw_email);

        if ('' === $email) {
            wp_send_json_error(array('message' => 'Please enter a valid email address'));
            return;
        }

        $result = $this->api->sync_client($domain_id, $email, $name, true);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Approve a pending client
     */
    public function ajax_approve_client() {
        $this->verify_ajax();

        $domain_id = $this->settings->get_domain_id();
        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $client_id = isset( $_POST['clientId'] ) ? sanitize_text_field( wp_unslash( $_POST['clientId'] ) ) : '';

        if (empty($domain_id) || empty($client_id)) {
            wp_send_json_error(array('message' => 'Project and client are required'));
            return;
        }

        $result = $this->api->update_client($domain_id, $client_id, true);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Remove a client
     */
    public function ajax_remove_client() {
        $this->verify_ajax();

        $domain_id = $this->settings->get_domain_id();
        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax()
        $client_id = isset( $_POST['clientId'] ) ? sanitize_text_field( wp_unslash( $_POST['clientId'] ) ) : '';

        if (empty($domain_id) || empty($client_id)) {
            wp_send_json_error(array('message' => 'Project and client are required'));
            return;
        }

        $result = $this->api->remove_client($domain_id, $client_id);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Save sync settings (auto-sync WordPress users)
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
     * AJAX: Save admin roles (who can manage this plugin)
     */
    public function ajax_save_admin_roles() {
        $this->verify_ajax();

        if (!current_user_can('administrator')) {
            wp_send_json_error(array('message' => 'Only administrators can change management roles.'));
            return;
        }

        // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Nonce verified in verify_ajax(), JSON decoded below
        $roles_json = isset( $_POST['roles'] ) ? wp_unslash( $_POST['roles'] ) : '[]';
        $roles = json_decode( $roles_json, true );

        if (json_last_error() !== JSON_ERROR_NONE || !is_array($roles)) {
            wp_send_json_error(array('message' => 'Invalid roles format'));
            return;
        }

        $sanitized_roles = array_map('sanitize_key', $roles);
        $this->settings->save_admin_roles($sanitized_roles);

        wp_send_json_success(array('roles' => $this->settings->get_admin_roles()));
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
        $signup_region = $this->signup_region_from_request();
        $signup_operation = $this->signup_operation_from_request();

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

        $result = $this->api->verify_register_code($email, $code, $company, get_site_url(), $signup_region, $signup_operation);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
        }

        $this->settings->save_connection($result['token'], $result['account']);
        $this->save_registered_domain($result);
        $this->settings->arm_onboarding();

        wp_send_json_success(array(
            'account' => $result['account'],
            'domain' => isset($result['domain']) ? $result['domain'] : null,
        ));
    }

    /**
     * AJAX: Get comments for the bound project (inbox)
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
        $limit = isset( $_POST['limit'] ) ? min(100, max(1, intval( $_POST['limit'] ))) : 50;
        $offset = isset( $_POST['offset'] ) ? max(0, intval( $_POST['offset'] )) : 0;
        $filters = array(
            'search' => isset( $_POST['search'] ) ? sanitize_text_field( wp_unslash( $_POST['search'] ) ) : '',
            'tags' => isset( $_POST['tags'] ) ? sanitize_text_field( wp_unslash( $_POST['tags'] ) ) : '',
            'priority' => isset( $_POST['priority'] ) ? sanitize_text_field( wp_unslash( $_POST['priority'] ) ) : '',
            'slug' => isset( $_POST['slug'] ) ? sanitize_text_field( wp_unslash( $_POST['slug'] ) ) : '',
            'archived' => isset( $_POST['archived'] ) && 'true' === $_POST['archived'],
        );
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        $result = $this->api->get_comments($domain_id, $status, $limit, $offset, $filters + $this->audience_filter());

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
            return;
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Update comment status, priority, visibility, tags, or archive state
     */
    public function ajax_update_comment() {
        $this->verify_ajax_read();  // All logged-in users can triage

        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No project selected'));
            return;
        }

        // phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax_read()
        $comment_id = isset( $_POST['commentId'] ) ? sanitize_text_field( wp_unslash( $_POST['commentId'] ) ) : '';
        $changes = array();
        foreach (array('status', 'priority', 'visibility') as $key) {
            if (!empty($_POST[$key])) {
                $changes[$key] = sanitize_text_field( wp_unslash( $_POST[$key] ) );
            }
        }
        if (isset($_POST['tags'])) {
            // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- JSON decoded and sanitized below
            $tags = json_decode( wp_unslash( $_POST['tags'] ), true );
            if (is_array($tags)) {
                $changes['tags'] = array_map('sanitize_text_field', $tags);
            }
        }
        if (isset($_POST['archived'])) {
            $changes['archived'] = 'true' === $_POST['archived'];
        }
        // phpcs:enable WordPress.Security.NonceVerification.Missing

        if (empty($comment_id)) {
            wp_send_json_error(array('message' => 'Comment ID is required'));
            return;
        }

        if (empty($changes)) {
            wp_send_json_error(array('message' => 'Nothing to update'));
            return;
        }

        // Only managers may archive or hide comments from clients
        if ((isset($changes['archived']) || isset($changes['visibility'])) && !$this->settings->current_user_can_manage()) {
            wp_send_json_error(array('message' => 'Permission denied.'));
            return;
        }

        $result = $this->api->update_comment($domain_id, $comment_id, $changes);

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error'], 'code' => isset($result['code']) ? $result['code'] : null));
            return;
        }

        delete_transient(self::RECENT_FEEDBACK_CACHE);
        delete_transient(self::CLIENT_FEEDBACK_CACHE);
        wp_send_json_success($result);
    }

    /**
     * Emit a diagnostic log line for reply-submission failures (WP_DEBUG only)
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

        $current_user = wp_get_current_user();
        $name = $current_user->display_name;
        $email = $current_user->user_email;

        if ( $has_file ) {
            // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized, WordPress.Security.NonceVerification.Missing -- Validated below, nonce verified in verify_ajax_read()
            $file = $_FILES['file'];

            if ( ! is_uploaded_file( $file['tmp_name'] ) ) {
                $this->log_reply_diag('invalid_upload', array('error' => $file['error'] ?? null));
                wp_send_json_error( array( 'code' => 'invalid_upload', 'message' => 'Invalid file upload' ) );
                return;
            }

            $allowed_types = array( 'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf' );
            $finfo = finfo_open( FILEINFO_MIME_TYPE );
            $mime_type = finfo_file( $finfo, $file['tmp_name'] );
            finfo_close( $finfo );

            if ( ! in_array( $mime_type, $allowed_types, true ) ) {
                $this->log_reply_diag('bad_mime', array('mime' => $mime_type));
                wp_send_json_error( array( 'code' => 'bad_mime', 'message' => 'File type not allowed. Allowed: images and PDF.' ) );
                return;
            }

            $max_size = 10 * 1024 * 1024;
            if ( $file['size'] > $max_size ) {
                $this->log_reply_diag('file_too_large', array('size' => $file['size']));
                wp_send_json_error( array( 'code' => 'file_too_large', 'message' => 'File too large (max 10MB)' ) );
                return;
            }

            $result = $this->api->add_reply_with_file($domain_id, $comment_id, $text, $name, $email, $file);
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
     * AJAX: Read the current WordPress user's personal mute for this project
     */
    public function ajax_get_my_notifications() {
        $this->verify_ajax_read();

        $domain_id = $this->settings->get_domain_id();
        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No project selected'));
            return;
        }

        $result = $this->api->get_personal_notifications($domain_id, wp_get_current_user()->user_email);
        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
            return;
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Mute or unmute this project for the current WordPress user only
     */
    public function ajax_save_my_notifications() {
        $this->verify_ajax_read();

        $domain_id = $this->settings->get_domain_id();
        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No project selected'));
            return;
        }

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce verified in verify_ajax_read()
        $muted = isset( $_POST['muted'] ) && 'true' === $_POST['muted'];

        $result = $this->api->set_personal_notifications($domain_id, wp_get_current_user()->user_email, $muted);
        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
            return;
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Mark the inbox as seen for the current user (per-user cursor)
     */
    public function ajax_mark_seen() {
        $this->verify_ajax_read();

        $this->settings->save_seen_at(get_current_user_id(), time());

        wp_send_json_success(array('seenAt' => $this->settings->get_seen_at(get_current_user_id())));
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

        $wp_users = $this->get_wordpress_users();
        $admin_roles = $this->settings->get_admin_roles();

        $synced = 0;
        $skipped = 0;
        $excluded = 0;
        $suggested = 0;
        $errors = 0;
        $error_details = array();

        foreach ($wp_users as $wp_user) {
            // Same role filter the widget applies: a user who can never see
            // the widget on this site does not get a SimpleCommenter account
            if (!$this->settings->is_role_enabled($wp_user['roles'])) {
                $excluded++;
                continue;
            }

            $email = $wp_user['email'];
            $name = $wp_user['name'];
            $role = $wp_user['role'];
            $is_wp_admin = ($role === 'administrator');
            $has_manage_permission = in_array($role, $admin_roles, true);

            $result = $this->api->sync_wp_user($domain_id, $email, $name, $role, $is_wp_admin, $has_manage_permission);

            if (isset($result['error'])) {
                if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
                    // phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log, WordPress.PHP.DevelopmentFunctions.error_log_print_r -- Debug logging
                    error_log( 'SimpleCommenter sync error for ' . $email . ': ' . print_r( $result, true ) );
                }
                if (isset($result['code']) && $result['code'] === 'MEMBER_LIMIT_REACHED') {
                    $skipped++;
                } else {
                    $errors++;
                    $error_msg = $result['error'];
                    if (isset($result['code']) && is_numeric($result['code']) && $result['code'] > 0) {
                        $error_msg .= ' (HTTP ' . $result['code'] . ')';
                    }
                    $error_details[] = array('email' => $email, 'error' => $error_msg);
                }
            } elseif (!isset($result['success']) && !isset($result['email'])) {
                $errors++;
                $error_details[] = array('email' => $email, 'error' => 'Unexpected API response');
            } else {
                $synced++;
                // Administrators and management roles are never made members
                // by the sync; the owner approves them from the suggestion
                if (!empty($result['suggested'])) {
                    $suggested++;
                }
            }
        }

        update_option('simco_last_sync_at', time());

        wp_send_json_success(array(
            'synced' => $synced,
            'skipped' => $skipped,
            'excluded' => $excluded,
            'suggested' => $suggested,
            'errors' => $errors,
            'total' => count($wp_users),
            'errorDetails' => $error_details,
            'lastSyncAt' => time(),
        ));
    }

    /**
     * AJAX: Get upgrade link (login link with redirect to pricing page)
     */
    public function ajax_get_upgrade_link() {
        $this->verify_ajax();

        $facts = $this->current_user_role_facts();
        $domain_id = $this->settings->get_domain_id();

        $result = $this->api->get_wp_login_link(
            $facts['user']->user_email,
            $facts['user']->display_name,
            $facts['wp_role'],
            $facts['is_wp_admin'],
            $facts['has_manage_permission'],
            $domain_id ?: '',
            '/app/pricing',
            $facts['user']->ID
        );

        if (isset($result['error'])) {
            wp_send_json_error(array('message' => $result['error']));
            return;
        }

        wp_send_json_success($result);
    }

    /**
     * AJAX: Sync current WordPress user to SimpleCommenter
     */
    public function ajax_sync_current_user() {
        $this->verify_ajax_read();

        $domain_id = $this->settings->get_domain_id();

        if (empty($domain_id)) {
            wp_send_json_error(array('message' => 'No project selected'));
            return;
        }

        $facts = $this->current_user_role_facts();

        $result = $this->api->sync_wp_user(
            $domain_id,
            $facts['user']->user_email,
            $facts['user']->display_name,
            $facts['wp_role'],
            $facts['is_wp_admin'],
            $facts['has_manage_permission']
        );

        if (isset($result['error'])) {
            $message = $result['error'];
            if (isset($result['code']) && $result['code'] === 'MEMBER_LIMIT_REACHED') {
                $message = 'Team member limit reached. Please ask the account owner to upgrade or remove an existing member.';
            }
            wp_send_json_error(array('message' => $message));
            return;
        }

        set_transient('simco_synced_user_' . $facts['user']->ID, true, DAY_IN_SECONDS);

        wp_send_json_success(array(
            'synced' => true,
            'email' => $facts['user']->user_email,
            'role' => $facts['is_wp_admin'] ? 'user' : ($facts['has_manage_permission'] ? 'team' : 'client'),
        ));
    }

    /**
     * Sanitize account data from JSON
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

        if (isset($account['trial']) && is_array($account['trial'])) {
            $sanitized['trial'] = array(
                'isTrial' => isset($account['trial']['isTrial']) ? (bool) $account['trial']['isTrial'] : false,
                'isPaid' => isset($account['trial']['isPaid']) ? (bool) $account['trial']['isPaid'] : false,
                'tier' => isset($account['trial']['tier']) ? sanitize_text_field($account['trial']['tier']) : '',
                'daysRemaining' => isset($account['trial']['daysRemaining']) ? absint($account['trial']['daysRemaining']) : 0,
                'expired' => isset($account['trial']['expired']) ? (bool) $account['trial']['expired'] : false,
            );
        }

        if (isset($account['domain']) && is_array($account['domain'])) {
            $sanitized['domain'] = $this->sanitize_domain_data($account['domain']);
        }

        return $sanitized;
    }

    /**
     * Sanitize domain data from JSON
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
