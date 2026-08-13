<?php
/**
 * Post-registration onboarding wizard
 *
 * Included from admin-page.php (same variable scope as render_page) when
 * $show_onboarding is true: account was just registered from this plugin
 * and the wizard has not been completed or skipped yet.
 */

if (!defined('ABSPATH')) {
    exit;
}

$simco_onb_site_url = get_site_url();
if (!empty($domain_settings['conditionalLoading'])) {
    $simco_onb_site_url = add_query_arg('simple-commenter', 'true', $simco_onb_site_url);
}
$simco_onb_sync_is_solo = isset($trial['tier']) && strtolower($trial['tier']) === 'solo';
?>

<div class="sc-card sc-onboarding">
    <div class="sc-onb-header">
        <div class="sc-onb-progress">
            <span class="sc-onb-dot active" data-onb-dot="0"></span>
            <span class="sc-onb-dot" data-onb-dot="1"></span>
            <span class="sc-onb-dot" data-onb-dot="2"></span>
            <span class="sc-onb-dot" data-onb-dot="3"></span>
            <span class="sc-onb-dot" data-onb-dot="4"></span>
        </div>
        <button type="button" class="button-link sc-onb-skip" id="sc-onb-skip">
            <?php esc_html_e('Skip setup', 'simple-commenter'); ?>
        </button>
    </div>

    <!-- Step 1: Welcome -->
    <div class="sc-onb-step" data-onb-step="0">
        <?php echo wp_kses( $simco_icon_logo, simco_get_allowed_svg_tags() ); ?>
        <h2><?php esc_html_e('Your account is ready!', 'simple-commenter'); ?></h2>
        <p><?php esc_html_e('Here\'s how Simple Commenter works:', 'simple-commenter'); ?></p>

        <div class="sc-connect-features">
            <div class="sc-connect-feature">
                <?php echo wp_kses( $simco_icon_check, simco_get_allowed_svg_tags() ); ?>
                <span><?php esc_html_e('The feedback widget now appears on your site — open any page to see it in the corner', 'simple-commenter'); ?></span>
            </div>
            <div class="sc-connect-feature">
                <?php echo wp_kses( $simco_icon_check, simco_get_allowed_svg_tags() ); ?>
                <span><?php esc_html_e('Click the widget and point anywhere on the page to leave your first comment', 'simple-commenter'); ?></span>
            </div>
            <div class="sc-connect-feature">
                <?php echo wp_kses( $simco_icon_check, simco_get_allowed_svg_tags() ); ?>
                <span><?php esc_html_e('Comments land in the Comments tab here and in your SimpleCommenter dashboard', 'simple-commenter'); ?></span>
            </div>
        </div>

        <div class="sc-onb-footer">
            <span></span>
            <button type="button" class="button button-primary sc-onb-next">
                <?php esc_html_e('Get Started', 'simple-commenter'); ?>
            </button>
        </div>
    </div>

    <!-- Step 2: Widget access mode -->
    <div class="sc-onb-step" data-onb-step="1" style="display:none;">
        <h2><?php esc_html_e('Who should see the widget?', 'simple-commenter'); ?></h2>
        <p><?php esc_html_e('Choose how the feedback widget loads on your site. You can change this later in Access settings.', 'simple-commenter'); ?></p>

        <div class="sc-client-access-options" style="margin-top: 16px;">
            <label class="sc-radio-option">
                <input type="radio" name="wizardAccessMode" value="wp_users" checked>
                <span class="sc-radio-content">
                    <strong><?php esc_html_e('WordPress users only', 'simple-commenter'); ?></strong>
                    <span><?php esc_html_e('Only logged-in WordPress users will see the widget. No separate login required — users are automatically identified and comments are tied to their name.', 'simple-commenter'); ?></span>
                </span>
            </label>
            <label class="sc-radio-option">
                <input type="radio" name="wizardAccessMode" value="sc_login">
                <span class="sc-radio-content">
                    <strong><?php esc_html_e('Simple Commenter login required', 'simple-commenter'); ?></strong>
                    <span><?php esc_html_e('The widget loads for everyone, but users must log in to Simple Commenter before they can comment. Ideal for collecting feedback from external reviewers who don\'t have WordPress accounts.', 'simple-commenter'); ?></span>
                </span>
            </label>
            <label class="sc-radio-option">
                <input type="radio" name="wizardAccessMode" value="public">
                <span class="sc-radio-content">
                    <strong><?php esc_html_e('No login required', 'simple-commenter'); ?></strong>
                    <span><?php esc_html_e('The widget is open to anyone who can access the page — no login of any kind needed. Works well for public sites or pages already behind a password.', 'simple-commenter'); ?></span>
                </span>
            </label>
        </div>

        <div class="sc-onb-footer">
            <button type="button" class="button sc-onb-back"><?php esc_html_e('Back', 'simple-commenter'); ?></button>
            <button type="button" class="button button-primary" id="sc-onb-save-access">
                <?php esc_html_e('Continue', 'simple-commenter'); ?>
            </button>
        </div>
    </div>

    <!-- Step 3: Sync WordPress users -->
    <div class="sc-onb-step" data-onb-step="2" style="display:none;">
        <h2><?php esc_html_e('Sync WordPress users?', 'simple-commenter'); ?></h2>
        <p><?php esc_html_e('Simple Commenter can automatically add your WordPress users to this project when they visit your site, so they can leave feedback without setting anything up.', 'simple-commenter'); ?></p>

        <div class="sc-field sc-toggle" style="margin-top: 16px;">
            <label>
                <input type="checkbox" id="sc-onb-auto-sync"
                       <?php checked(!$simco_onb_sync_is_solo); ?>
                       <?php disabled($simco_onb_sync_is_solo); ?>>
                <strong><?php esc_html_e('Automatically sync WordPress users', 'simple-commenter'); ?></strong>
            </label>
        </div>
        <?php if ($simco_onb_sync_is_solo): ?>
            <p class="description" style="color: #b32d2e;">
                <?php esc_html_e('Not available on the Solo plan. Upgrade to sync team members automatically.', 'simple-commenter'); ?>
            </p>
        <?php endif; ?>

        <div class="sc-role-mapping-box">
            <span class="sc-role-mapping-title"><?php esc_html_e('How WordPress roles sync:', 'simple-commenter'); ?></span>
            <ul class="sc-role-mapping-list">
                <li><strong><?php esc_html_e('WordPress Administrators', 'simple-commenter'); ?></strong> &rarr; <?php esc_html_e('Team Member (Workspace Admin) — uses a member slot, gets full dashboard access', 'simple-commenter'); ?></li>
                <li><strong><?php esc_html_e('Roles with Management Permission', 'simple-commenter'); ?></strong> &rarr; <?php esc_html_e('Team Member (Team Lead) — uses a member slot, can manage comments', 'simple-commenter'); ?></li>
                <li><strong><?php esc_html_e('Everyone else', 'simple-commenter'); ?></strong> &rarr; <?php esc_html_e('Client (free, unlimited) — can leave feedback only', 'simple-commenter'); ?></li>
            </ul>
        </div>

        <div class="sc-sync-actions" id="sc-onb-sync-all-row">
            <button type="button" class="button" id="sc-onb-sync-all" <?php disabled($simco_onb_sync_is_solo); ?>>
                <?php esc_html_e('Sync all users now', 'simple-commenter'); ?>
            </button>
            <span id="sc-onb-sync-status" class="sc-sync-status"></span>
        </div>

        <div class="sc-onb-footer">
            <button type="button" class="button sc-onb-back"><?php esc_html_e('Back', 'simple-commenter'); ?></button>
            <button type="button" class="button button-primary" id="sc-onb-save-sync">
                <?php esc_html_e('Continue', 'simple-commenter'); ?>
            </button>
        </div>
    </div>

    <!-- Step 4: Invite team & clients -->
    <div class="sc-onb-step" data-onb-step="3" style="display:none;">
        <h2><?php esc_html_e('Invite your team and clients', 'simple-commenter'); ?></h2>
        <p><?php esc_html_e('Team members get access to the SimpleCommenter dashboard and use a member slot. Clients are free and unlimited — they can leave feedback on your site.', 'simple-commenter'); ?></p>
        <p><?php esc_html_e('Invitations are sent by email from your dashboard.', 'simple-commenter'); ?></p>

        <div class="sc-onb-actions">
            <button type="button" class="button" id="sc-onb-open-invite">
                <?php echo wp_kses( $simco_icon_external, simco_get_allowed_svg_tags() ); ?>
                <?php esc_html_e('Open invite screen', 'simple-commenter'); ?>
            </button>
        </div>

        <div class="sc-onb-footer">
            <button type="button" class="button sc-onb-back"><?php esc_html_e('Back', 'simple-commenter'); ?></button>
            <button type="button" class="button button-primary sc-onb-next">
                <?php esc_html_e('Continue', 'simple-commenter'); ?>
            </button>
        </div>
    </div>

    <!-- Step 5: Done -->
    <div class="sc-onb-step" data-onb-step="4" style="display:none;">
        <h2><?php esc_html_e('You\'re all set!', 'simple-commenter'); ?></h2>
        <p><?php esc_html_e('Open your site to leave your first comment — the widget is waiting in the corner of the page.', 'simple-commenter'); ?></p>

        <div class="sc-onb-actions">
            <a href="<?php echo esc_url($simco_onb_site_url); ?>" target="_blank" class="button button-primary">
                <?php echo wp_kses( $simco_icon_external, simco_get_allowed_svg_tags() ); ?>
                <?php esc_html_e('Open your site', 'simple-commenter'); ?>
            </a>
            <button type="button" class="button" id="sc-onb-open-dashboard">
                <?php echo wp_kses( $simco_icon_external, simco_get_allowed_svg_tags() ); ?>
                <?php esc_html_e('Open Dashboard', 'simple-commenter'); ?>
            </button>
        </div>

        <div class="sc-onb-footer">
            <button type="button" class="button sc-onb-back"><?php esc_html_e('Back', 'simple-commenter'); ?></button>
            <button type="button" class="button button-primary" id="sc-onb-finish">
                <?php esc_html_e('Finish Setup', 'simple-commenter'); ?>
            </button>
        </div>
    </div>

    <div class="sc-error" id="sc-onb-error" style="display:none;"></div>
</div>
