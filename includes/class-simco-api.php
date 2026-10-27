<?php
/**
 * SimpleCommenter API Client
 *
 * Handles all communication with the SimpleCommenter API
 */

if (!defined('ABSPATH')) {
    exit;
}

class Simco_API {

    /**
     * The API's answer for a token that no longer exists or was revoked
     */
    const DEAD_TOKEN_CODE = 'integration_token_invalid';

    /**
     * API base URL
     */
    private $base_url;

    /**
     * Request timeout in seconds
     */
    private $timeout = 30;

    /**
     * Constructor
     */
    public function __construct() {
        $this->base_url = SIMCO_API_BASE;
    }

    /**
     * Get integration token from options
     */
    private function get_token() {
        return get_option('simco_integration_token', '');
    }

    /**
     * True once the API has said the stored token no longer exists or was
     * revoked. Nothing is sent with it again until someone signs in, which
     * clears the mark (Simco_Settings::save_connection()).
     *
     * @return bool
     */
    public function is_token_dead() {
        $token = $this->get_token();
        $dead = get_option('simco_dead_token', '');
        return $token !== '' && $dead !== '' && hash_equals($dead, hash('sha256', $token));
    }

    /**
     * Make API request
     *
     * @param string $endpoint API endpoint
     * @param string $method HTTP method
     * @param array|null $body Request body
     * @param bool $use_token Whether to include integration token
     * @return array Response data or error
     */
    private function request($endpoint, $method = 'GET', $body = null, $use_token = true) {
        $url = $this->base_url . $endpoint;

        $args = array(
            'method' => $method,
            'timeout' => $this->timeout,
            'headers' => array(
                'Content-Type' => 'application/json',
            ),
        );

        // Add integration token if available and requested
        if ($use_token && $this->get_token()) {
            if ($this->is_token_dead()) {
                return array(
                    'error' => 'Simple Commenter no longer accepts this site\'s connection. Sign in again to reconnect.',
                    'code' => 401,
                    'api_code' => self::DEAD_TOKEN_CODE,
                );
            }
            $args['headers']['X-Integration-Token'] = $this->get_token();
        }

        // Add body for POST/PUT requests
        if ($body) {
            $args['body'] = wp_json_encode($body);
        }

        // Make request
        $response = wp_remote_request($url, $args);

        // Check for WP error
        if (is_wp_error($response)) {
            return array(
                'error' => $response->get_error_message(),
                'code' => 0,
            );
        }

        // Parse response
        $response_body = wp_remote_retrieve_body($response);
        $response_code = wp_remote_retrieve_response_code($response);
        $data = json_decode($response_body, true);

        // Handle error responses
        if ($response_code >= 400) {
            if (intval($response_code) === 401 && isset($data['code']) && $data['code'] === self::DEAD_TOKEN_CODE && isset($args['headers']['X-Integration-Token'])) {
                update_option('simco_dead_token', hash('sha256', $args['headers']['X-Integration-Token']));
            }
            return array(
                'error' => isset($data['error']) ? $data['error'] : (isset($data['message']) ? $data['message'] : 'Simple Commenter API returned HTTP ' . intval($response_code)),
                'code' => $response_code,
                // The API's own machine-readable code (e.g. MEMBER_LIMIT_REACHED).
                // Kept separate so it is not overwritten by the HTTP status.
                'api_code' => isset($data['code']) ? $data['code'] : '',
            );
        }

        return $data;
    }

    /**
     * Register new account
     *
     * @param string $email User email
     * @param string $password User password
     * @param string $company Company name
     * @param string $site_url WordPress site URL
     * @param string $signup_region New workspace home, defaulting to EU for legacy callers
     * @param string|null $signup_operation Stable browser operation for safe signup retries
     * @return array Response data
     */
    public function register($email, $password, $company, $site_url, $signup_region = 'eu', $signup_operation = null) {
        if (!in_array($signup_region, array('eu', 'us', 'au'), true)) {
            return array('error' => 'Choose a valid workspace region.');
        }
        return $this->request('/external/register', 'POST', array(
            'email' => $email,
            'password' => $password,
            'company' => $company,
            'siteUrl' => $site_url,
            'source' => 'wordpress',
            'signupRegionId' => $signup_region,
            'signupOperationId' => $signup_operation,
        ), false);
    }

    /** Public signup capabilities never need the connected account's integration credential. */
    public function get_signup_regions() {
        return $this->request('/users/signup-regions', 'GET', null, false);
    }

    /**
     * Connect existing account
     *
     * @param string $email User email
     * @param string $password User password
     * @return array Response data
     */
    public function connect($email, $password) {
        return $this->request('/external/connect', 'POST', array(
            'email' => $email,
            'password' => $password,
            'source' => 'wordpress',
        ), false);
    }

    /**
     * Get account information
     *
     * @return array Account info
     */
    public function get_account_info() {
        return $this->request('/external/account', 'GET');
    }

    /**
     * Get list of domains
     *
     * @return array Domains list
     */
    public function get_domains() {
        return $this->request('/external/domains', 'GET');
    }

    /**
     * Add new domain
     *
     * @param string $project_name Project name
     * @param string $domain Domain URL
     * @return array New domain data
     */
    public function add_domain($project_name, $domain) {
        return $this->request('/external/domains', 'POST', array(
            'projectName' => $project_name,
            'domain' => $domain,
        ));
    }

    /**
     * Get domain settings
     *
     * @param string $domain_id Domain ID
     * @return array Domain settings
     */
    public function get_domain_settings($domain_id) {
        return $this->request('/external/domains/' . $domain_id . '/settings', 'GET');
    }

    /**
     * Update domain settings
     *
     * @param string $domain_id Domain ID
     * @param array $settings Settings to update
     * @return array Updated settings
     */
    public function update_domain_settings($domain_id, $settings) {
        return $this->request('/external/domains/' . $domain_id . '/settings', 'PUT', $settings);
    }

    /**
     * Disconnect (revoke token)
     *
     * @return array Response
     */
    public function disconnect() {
        $result = $this->request('/external/disconnect', 'POST');

        // Clear local token regardless of API response
        delete_option('simco_integration_token');

        return $result;
    }

    /**
     * Get login link for auto-login to dashboard
     *
     * @return array Login link data
     * @deprecated Use get_wp_login_link() for properly scoped access
     */
    public function get_login_link() {
        return $this->request('/external/login-link', 'GET');
    }

    /**
     * Get WordPress user login link for dashboard access
     *
     * Role mapping:
     * - WordPress Administrator -> SimpleCommenter member (role: "user")
     * - WordPress user with SC management permission -> SimpleCommenter member (role: "team")
     * - Everyone else -> SimpleCommenter client
     *
     * @param string $email WordPress user email
     * @param string $name WordPress user display name
     * @param string $wp_role WordPress role slug
     * @param bool $is_wp_admin Whether user is WP administrator
     * @param bool $has_manage_permission Whether user has SC management permission
     * @param string $domain_id The domain ID for client scoping
     * @param string $redirect Optional redirect path after login (e.g., '/app/pricing')
     * @return array Response with login URL and token
     */
    public function get_wp_login_link($email, $name, $wp_role, $is_wp_admin, $has_manage_permission, $domain_id, $redirect = null, $wp_user_id = null) {
        $data = array(
            'email' => $email,
            'name' => $name,
            'wpRole' => $wp_role,
            'isWpAdmin' => $is_wp_admin,
            'hasManagePermission' => $has_manage_permission,
            'domainId' => $domain_id,
        );

        if ($redirect) {
            $data['redirect'] = $redirect;
        }

        if (!empty($wp_user_id)) {
            $data['wpUserId'] = intval($wp_user_id);
        }

        return $this->request('/external/wp-login', 'POST', $data);
    }

    /**
     * Start the owner-verification flow for a WordPress user.
     *
     * @param int    $wp_user_id WordPress user ID requesting verification
     * @param string $return_url URL of the plugin admin page to return to
     * @return array { code, verifyUrl } on success, or { error }
     */
    public function start_owner_verify($wp_user_id, $return_url) {
        return $this->request('/external/wp-verify-owner/start', 'POST', array(
            'wpUserId' => intval($wp_user_id),
            'returnUrl' => $return_url,
        ));
    }

    /**
     * Check whether a previously started owner verification has been confirmed.
     *
     * @param string $code Verification code returned from start_owner_verify
     * @return array { confirmed, wpUserId? }
     */
    public function check_owner_verify($code) {
        return $this->request('/external/wp-verify-owner/check', 'POST', array(
            'code' => $code,
        ));
    }

    /**
     * Get Google OAuth URL for WordPress redirect
     *
     * @param string $return_url URL to return to after auth
     * @param string $action "login" or "register"
     * @return string Google OAuth URL
     */
    public function get_google_auth_url($return_url, $action = 'login') {
        $base = str_replace('/api', '', $this->base_url);
        return $base . '/api/external/google-auth?' . http_build_query(array(
            'returnUrl' => $return_url,
            'action' => $action,
        ));
    }

    /**
     * Get clients for a domain
     *
     * @param string $domain_id Domain ID
     * @return array Clients list
     */
    public function get_clients($domain_id) {
        return $this->request('/external/clients?domainId=' . urlencode($domain_id), 'GET');
    }

    /**
     * Sync/add a client (WordPress user)
     *
     * @param string $domain_id Domain ID
     * @param string $email Client email
     * @param string $name Client name
     * @param bool $auto_approve Auto-approve the client
     * @return array Response
     */
    public function sync_client($domain_id, $email, $name, $auto_approve = true) {
        return $this->request('/external/clients', 'POST', array(
            'domainId' => $domain_id,
            'email' => $email,
            'name' => $name,
            'autoApprove' => $auto_approve,
        ));
    }

    /**
     * Sync WordPress user based on their role
     *
     * Role mapping:
     * - WordPress Administrator -> SimpleCommenter member (role: "user")
     * - WordPress user with SC management permission -> SimpleCommenter member (role: "team")
     * - Everyone else -> SimpleCommenter client
     *
     * @param string $domain_id Domain ID
     * @param string $email User email
     * @param string $name User display name
     * @param string $wp_role WordPress role slug
     * @param bool $is_wp_admin Whether user is WP administrator
     * @param bool $has_manage_permission Whether user has SC management permission
     * @return array Response
     */
    public function sync_wp_user($domain_id, $email, $name, $wp_role, $is_wp_admin, $has_manage_permission) {
        return $this->request('/external/wp-login', 'POST', array(
            'email' => $email,
            'name' => $name,
            'wpRole' => $wp_role,
            'isWpAdmin' => $is_wp_admin,
            'hasManagePermission' => $has_manage_permission,
            'domainId' => $domain_id,
            'syncOnly' => true,  // Flag to indicate this is just a sync, not a login request
        ));
    }

    /**
     * Get team members
     *
     * @return array Members list
     */
    public function get_members() {
        return $this->request('/external/members', 'GET');
    }

    /**
     * Add a team member
     *
     * @param string $email Member email
     * @param string $name Member name
     * @param string $role Member role (admin, user, team)
     * @return array Response
     */
    public function add_member($email, $name, $role = 'team') {
        return $this->request('/external/members', 'POST', array(
            'email' => $email,
            'name' => $name,
            'role' => $role,
        ));
    }

    /**
     * Get team members with their assignment on a project
     *
     * @param string $domain_id Domain ID (adds an `assigned` flag per member)
     * @return array Members list
     */
    public function get_members_for_domain($domain_id) {
        return $this->request('/external/members?domainId=' . urlencode($domain_id), 'GET');
    }

    /**
     * Assign or unassign a team member on a project
     *
     * @param string $member_id Member ID
     * @param string $domain_id Domain ID
     * @param bool $assigned Whether the member should be on the project
     * @return array Response
     */
    public function assign_member($member_id, $domain_id, $assigned) {
        return $this->request('/external/members', 'PUT', array(
            'memberId' => $member_id,
            'domainId' => $domain_id,
            'assigned' => (bool) $assigned,
        ));
    }

    /**
     * Remove a team member
     *
     * @param string $member_id Member ID
     * @return array Response
     */
    public function remove_member($member_id) {
        return $this->request('/external/members?memberId=' . urlencode($member_id), 'DELETE');
    }

    /**
     * WordPress users suggested for the team (administrators and management
     * roles the sync found) that the owner has not decided on yet
     *
     * @param string $domain_id Domain ID, limits the list to this project
     * @return array Suggestions list
     */
    public function get_member_suggestions($domain_id = '') {
        $query = !empty($domain_id) ? '?domainId=' . urlencode($domain_id) : '';
        return $this->request('/external/members/suggestions' . $query, 'GET');
    }

    /**
     * Give a suggested person a seat
     *
     * @param string $suggestion_id Suggestion ID
     * @param string $role "user" (Admin) or "team" (Team Lead)
     * @return array Response with the new member
     */
    public function approve_member_suggestion($suggestion_id, $role) {
        return $this->request('/external/members/suggestions', 'POST', array(
            'id' => $suggestion_id,
            'role' => $role,
        ));
    }

    /**
     * Keep a suggested person as a client
     *
     * @param string $suggestion_id Suggestion ID
     * @return array Response
     */
    public function dismiss_member_suggestion($suggestion_id) {
        return $this->request('/external/members/suggestions?id=' . urlencode($suggestion_id), 'DELETE');
    }

    /**
     * Get client token for auto-login
     *
     * @param string $domain_id Domain ID
     * @param string $email Client email
     * @return array Response with token
     */
    public function get_client_token($domain_id, $email) {
        return $this->request('/external/client-token', 'POST', array(
            'domainId' => $domain_id,
            'email' => $email,
        ));
    }

    /**
     * Personal per-project mute for a WordPress user (owner or team member)
     *
     * @param string $domain_id Domain ID
     * @param string $email WordPress user email
     * @return array { kind: owner|member|none, optin, muted } or { error }
     */
    public function get_personal_notifications($domain_id, $email) {
        $query = http_build_query(array('domainId' => $domain_id, 'email' => $email));
        return $this->request('/external/notifications?' . $query, 'GET');
    }

    /**
     * @param string $domain_id Domain ID
     * @param string $email WordPress user email
     * @param bool $muted True to stop emails about this project for that person
     * @return array Same shape as get_personal_notifications(), or { error }
     */
    public function set_personal_notifications($domain_id, $email, $muted) {
        return $this->request('/external/notifications', 'POST', array(
            'domainId' => $domain_id,
            'email' => $email,
            'muted' => (bool) $muted,
        ));
    }

    /**
     * Read the project's JS API state (enabled flags + identity secret)
     *
     * @param string $domain_id Domain ID
     * @return array { enabled, autoCreateClients, secret, ... } or { error }
     */
    public function get_js_api($domain_id) {
        return $this->request('/external/js-api?domainId=' . urlencode($domain_id), 'GET');
    }

    /**
     * Enable the JS API for the project and make sure it has a secret.
     * Used when Access is set to "WordPress users, automatically".
     *
     * @param string $domain_id Domain ID
     * @return array Same shape as get_js_api(), or { error, code }
     */
    public function enable_js_api($domain_id) {
        return $this->request('/external/js-api', 'POST', array(
            'domainId' => $domain_id,
            'enabled' => true,
            'autoCreateClients' => true,
        ));
    }

    /**
     * Check if API is configured and connected
     *
     * @return bool
     */
    public function is_connected() {
        return !empty($this->get_token());
    }

    /**
     * Verify token is still valid
     *
     * @return bool
     */
    public function verify_connection() {
        if (!$this->is_connected()) {
            return false;
        }

        $result = $this->get_account_info();
        return !isset($result['error']);
    }

    /**
     * Send login code to email
     *
     * @param string $email User email
     * @return array Response data
     */
    public function send_login_code($email) {
        return $this->request('/external/login-code', 'POST', array(
            'email' => $email,
            'source' => 'wordpress',
        ), false);
    }

    /**
     * Verify login code and get integration token
     *
     * @param string $email User email
     * @param string $code 6-digit login code
     * @return array Response with token and account data
     */
    public function verify_login_code($email, $code) {
        return $this->request('/external/login-code/verify', 'POST', array(
            'email' => $email,
            'code' => $code,
            'source' => 'wordpress',
        ), false);
    }

    /**
     * Send registration code to email
     *
     * @param string $email User email
     * @return array Response data
     */
    public function send_register_code($email) {
        return $this->request('/external/register-code', 'POST', array(
            'email' => $email,
            'source' => 'wordpress',
        ), false);
    }

    /**
     * Verify registration code and create account
     *
     * @param string $email User email
     * @param string $code 6-digit registration code
     * @param string $company Company name
     * @param string $site_url WordPress site URL
     * @param string $signup_region New workspace home, defaulting to EU for legacy callers
     * @param string|null $signup_operation Stable browser operation for safe signup retries
     * @return array Response with token and account data
     */
    public function verify_register_code($email, $code, $company, $site_url, $signup_region = 'eu', $signup_operation = null) {
        if (!in_array($signup_region, array('eu', 'us', 'au'), true)) {
            return array('error' => 'Choose a valid workspace region.');
        }
        return $this->request('/external/register-code/verify', 'POST', array(
            'email' => $email,
            'code' => $code,
            'company' => $company,
            'siteUrl' => $site_url,
            'source' => 'wordpress',
            'signupRegionId' => $signup_region,
            'signupOperationId' => $signup_operation,
        ), false);
    }

    /**
     * Get comments for a domain
     *
     * @param string $domain_id Domain ID
     * @param string $status Optional status filter (comma-separated)
     * @param int $limit Max comments to return
     * @param int $offset Pagination offset
     * @return array Comments data
     */
    public function get_comments($domain_id, $status = '', $limit = 50, $offset = 0, $filters = array()) {
        $params = array(
            'domainId' => $domain_id,
            'status' => $status,
            'limit' => $limit,
            'offset' => $offset,
            // Element data feeds the dev brief facts row (selector)
            'include' => 'element,metadata_full',
        );
        foreach (array('search', 'tags', 'priority', 'slug') as $key) {
            if (!empty($filters[$key])) {
                $params[$key] = $filters[$key];
            }
        }
        if (!empty($filters['archived'])) {
            $params['archived'] = 'true';
        }
        $query = http_build_query(array_filter($params, function ($v) {
            return $v !== '' && $v !== null;
        }));
        return $this->request('/external/comments?' . $query, 'GET');
    }

    /**
     * Update a comment: status, priority, visibility, tags, or archive state
     *
     * @param string $domain_id Domain ID
     * @param string $comment_id Comment ID
     * @param array $changes Any of status, priority, visibility, tags (array), archived (bool)
     * @return array Response
     */
    public function update_comment($domain_id, $comment_id, $changes = array()) {
        $data = array(
            'domainId' => $domain_id,
            'commentId' => $comment_id,
        );
        foreach (array('status', 'priority', 'visibility') as $key) {
            if (!empty($changes[$key])) {
                $data[$key] = $changes[$key];
            }
        }
        if (isset($changes['tags']) && is_array($changes['tags'])) {
            $data['tags'] = array_values($changes['tags']);
        }
        if (isset($changes['archived'])) {
            $data['archived'] = (bool) $changes['archived'];
        }
        return $this->request('/external/comments/update', 'POST', $data);
    }

    /**
     * Remove a client from a domain
     *
     * @param string $domain_id Domain ID
     * @param string $client_id Client ID
     * @return array Response
     */
    public function remove_client($domain_id, $client_id) {
        $query = http_build_query(array('domainId' => $domain_id, 'clientId' => $client_id));
        return $this->request('/external/clients?' . $query, 'DELETE');
    }

    /**
     * Approve or un-approve a client on a domain
     *
     * @param string $domain_id Domain ID
     * @param string $client_id Client ID
     * @param bool $approved Approval state
     * @return array Response
     */
    public function update_client($domain_id, $client_id, $approved) {
        return $this->request('/external/clients', 'PUT', array(
            'domainId' => $domain_id,
            'clientId' => $client_id,
            'approved' => (bool) $approved,
        ));
    }

    /**
     * Add reply to a comment
     *
     * @param string $domain_id Domain ID
     * @param string $comment_id Comment ID
     * @param string $text Reply text
     * @param string $name Author name
     * @param string $email Author email
     * @return array Response
     */
    public function add_reply($domain_id, $comment_id, $text, $name = '', $email = '') {
        return $this->request('/external/comments/reply', 'POST', array(
            'domainId' => $domain_id,
            'commentId' => $comment_id,
            'text' => $text,
            'name' => $name,
            'email' => $email,
        ));
    }

    /**
     * Add reply with file attachment
     *
     * @param string $domain_id Domain ID
     * @param string $comment_id Comment ID
     * @param string $text Reply text
     * @param string $name Author name
     * @param string $email Author email
     * @param array $file File array from $_FILES
     * @return array Response
     */
    public function add_reply_with_file($domain_id, $comment_id, $text, $name, $email, $file) {
        $url = $this->base_url . '/external/comments/reply';

        $boundary = wp_generate_password(24, false);

        $body = '';

        // Add text fields
        $fields = array(
            'domainId' => $domain_id,
            'commentId' => $comment_id,
            'text' => $text,
            'name' => $name,
            'email' => $email,
        );

        foreach ($fields as $field_name => $value) {
            $body .= "--{$boundary}\r\n";
            $body .= "Content-Disposition: form-data; name=\"{$field_name}\"\r\n\r\n";
            $body .= "{$value}\r\n";
        }

        // Add file
        if ($file && isset($file['tmp_name']) && file_exists($file['tmp_name'])) {
            $file_content = file_get_contents($file['tmp_name']);
            $file_name = isset($file['name']) ? sanitize_file_name($file['name']) : 'upload';
            $file_type = isset($file['type']) ? sanitize_mime_type($file['type']) : 'application/octet-stream';

            $body .= "--{$boundary}\r\n";
            $body .= "Content-Disposition: form-data; name=\"file\"; filename=\"{$file_name}\"\r\n";
            $body .= "Content-Type: {$file_type}\r\n\r\n";
            $body .= $file_content . "\r\n";
        }

        $body .= "--{$boundary}--\r\n";

        $args = array(
            'method' => 'POST',
            'timeout' => $this->timeout,
            'headers' => array(
                'Content-Type' => 'multipart/form-data; boundary=' . $boundary,
                'X-Integration-Token' => $this->get_token(),
            ),
            'body' => $body,
        );

        $response = wp_remote_request($url, $args);

        if (is_wp_error($response)) {
            return array(
                'error' => $response->get_error_message(),
                'code' => 0,
            );
        }

        $response_body = wp_remote_retrieve_body($response);
        $response_code = wp_remote_retrieve_response_code($response);
        $data = json_decode($response_body, true);

        if ($response_code >= 400) {
            return array(
                'error' => isset($data['error']) ? $data['error'] : 'Failed to add reply',
                'code' => $response_code,
            );
        }

        return $data;
    }
}
