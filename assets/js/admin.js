/**
 * SimpleCommenter Admin JavaScript
 */

(function($) {
    'use strict';

    var THEME_PRESETS = {
        'default':  { primary: '#F7D070', text: '#222222', border: '#E1E1E1', background: '#ffffff', iconStroke: '#222222', name: 'Default' },
        sky:        { primary: '#62B0E8', text: '#222222', border: '#E1E1E1', background: '#ffffff', iconStroke: '#222222', name: 'Sky' },
        grass:      { primary: '#7BC47F', text: '#222222', border: '#E1E1E1', background: '#ffffff', iconStroke: '#222222', name: 'Grass' },
        dark:       { primary: '#F7D070', text: '#F7F7F7', border: '#3B3B3B', background: '#222222', iconStroke: '#D4C5A0', name: 'Dark' },
        sunset:     { primary: '#f97316', text: '#1c1917', border: '#d6d3d1', background: '#fafaf9', iconStroke: '#7c2d12', name: 'Sunset' },
        ocean:      { primary: '#06b6d4', text: '#164e63', border: '#a5f3fc', background: '#ecfeff', iconStroke: '#164e63', name: 'Ocean' },
        midnight:   { primary: '#8b5cf6', text: '#e9d5ff', border: '#6d28d9', background: '#1e1b4b', iconStroke: '#ede9fe', name: 'Midnight' },
        rose:       { primary: '#E66A6A', text: '#610404', border: '#FACDCD', background: '#FFEEEE', iconStroke: '#911111', name: 'Rose' },
        emerald:    { primary: '#10b981', text: '#064e3b', border: '#6ee7b7', background: '#ecfdf5', iconStroke: '#065f46', name: 'Emerald' },
        lavender:   { primary: '#a855f7', text: '#581c87', border: '#d8b4fe', background: '#faf5ff', iconStroke: '#6b21a8', name: 'Lavender' }
    };

    var CLASSIC_HIDDEN_PRESETS = ['dark', 'midnight'];

    var POSITION_TO_ALIGN = {
        'bottom-right': 0,
        'bottom-center': 1,
        'bottom-left': 2,
        'side-right': 3,
        'side-left': 4
    };

    function isPillVersion(v) {
        var s = String(v); return s === 'pill' || s === '6' || s === 'v2';
    }

    const SC = {
        /**
         * Initialize
         */
        init: function() {
            this.bindEvents();
            this.refreshAccount(); // Refresh account on load (upgrades token permissions if needed)
            this.loadDomains();
            this.loadMembers();
            this.loadClients();
            this.initComments(); // Initialize comments if on comments tab
            this.initThemeUI(); // Initialize theme section interactions
        },

        /**
         * Refresh account info and domain settings (also upgrades token permissions)
         */
        refreshAccount: function() {
            // Only refresh if connected (check if settings section exists)
            if (!$('#sc-settings-form').length) {
                return;
            }

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_refresh_account',
                    nonce: simcoAdmin.nonce
                },
                success: function(response) {
                    // Reload page if domain settings changed on the web dashboard
                    if (response.success && response.data && response.data.settingsChanged) {
                        location.reload();
                    }
                }
            });
        },

        /**
         * Bind event handlers
         */
        bindEvents: function() {
            // Tab switching (login/register)
            $('.sc-tab').on('click', this.handleTabSwitch);

            // Settings tab switching
            $('.sc-settings-tab').on('click', this.handleSettingsTabSwitch);

            // Login form
            $('#sc-login-form').on('submit', this.handleLogin.bind(this));

            // Register form
            $('#sc-register-form').on('submit', this.handleRegister.bind(this));

            // Google login/register buttons
            $('#sc-google-login').on('click', this.handleGoogleLogin.bind(this));
            $('#sc-google-register').on('click', this.handleGoogleRegister.bind(this));

            // Open Dashboard
            $('#sc-open-dashboard').on('click', this.handleOpenDashboard.bind(this));

            // Verify as account owner button (shown when WP email != SC account email)
            $('#sc-verify-as-owner').on('click', this.handleVerifyAsOwner.bind(this));

            // Sync current user (Connect to SimpleCommenter button)
            $('#sc-sync-me').on('click', this.handleSyncCurrentUser.bind(this));

            // Disconnect (in settings, header, and project selection page)
            $('#sc-disconnect, #sc-disconnect-header, #sc-disconnect-select').on('click', this.handleDisconnect.bind(this));

            // Upgrade button
            $('#sc-upgrade-btn').on('click', this.handleUpgrade.bind(this));

            // Change project button (shown on domain mismatch)
            $('#sc-change-project-btn').on('click', this.handleChangeProject.bind(this));

            // Add domain - bound dynamically in renderDomains

            // Settings form
            $('#sc-settings-form').on('submit', this.handleSaveSettings.bind(this));

            // Roles form
            $('#sc-roles-form').on('submit', this.handleSaveRoles.bind(this));

            // Sync settings
            $('#sc-save-sync').on('click', this.handleSaveSyncSettings.bind(this));

            // Sync Now button
            $('#sc-sync-now').on('click', this.handleSyncNow.bind(this));

            // Team members
            $('#sc-add-member').on('click', this.handleAddMember.bind(this));

            // Clients
            $('#sc-add-client').on('click', this.handleAddClient.bind(this));

            // Admin roles form
            $('#sc-admin-roles-form').on('submit', this.handleSaveAdminRoles.bind(this));

            // Access mode
            $('#sc-save-access').on('click', this.handleSaveAccessMode.bind(this));
            $('input[name="accessMode"]').on('change', this.updateAccessSubSections);
            $('#sc-save-client-access').on('click', this.handleSaveClientAccess.bind(this));

            // Access preference (onboarding)
            $('#sc-save-onboarding-access').on('click', function() {
                var mode = $('input[name="onboardingAccessMode"]:checked').val() || 'wp_users';
                SC.saveAccessPreference(mode);
            });

            // Post-registration onboarding wizard
            if ($('.sc-onboarding').length) {
                $('.sc-onboarding .sc-onb-next').on('click', function() {
                    SC.onbShowStep(SC.onbCurrentStep + 1);
                });
                $('.sc-onboarding .sc-onb-back').on('click', function() {
                    SC.onbShowStep(SC.onbCurrentStep - 1);
                });
                $('#sc-onb-skip').on('click', this.onbSkip.bind(this));
                $('#sc-onb-finish').on('click', this.onbFinish.bind(this));
                $('#sc-onb-save-access').on('click', this.onbSaveAccess.bind(this));
                $('#sc-onb-save-sync').on('click', this.onbSaveSync.bind(this));
                $('#sc-onb-sync-all').on('click', this.onbSyncAll.bind(this));
                $('#sc-onb-open-invite').on('click', this.onbOpenInvite.bind(this));
                $('#sc-onb-open-dashboard').on('click', this.onbOpenDashboard.bind(this));
                $('#sc-onb-auto-sync').on('change', function() {
                    $('#sc-onb-sync-all-row').toggle($(this).is(':checked'));
                }).trigger('change');
            }

            // Change project
            $('#sc-change-project').on('click', this.handleChangeProject.bind(this));

            // Login method tabs (password/code)
            $('.sc-login-method').on('click', this.handleLoginMethodSwitch);

            // Code login forms
            $('#sc-code-email-form').on('submit', this.handleSendCode.bind(this));
            $('#sc-code-verify-form').on('submit', this.handleVerifyCode.bind(this));
            $('#sc-resend-code').on('click', this.handleResendCode.bind(this));

            // Register method tabs (password/code)
            $('.sc-register-method').on('click', this.handleRegisterMethodSwitch);

            // Code registration forms
            $('#sc-reg-code-email-form').on('submit', this.handleSendRegCode.bind(this));
            $('#sc-reg-code-verify-form').on('submit', this.handleVerifyRegCode.bind(this));
            $('#sc-reg-resend-code').on('click', this.handleResendRegCode.bind(this));

            // Check for Google OAuth callback
            this.checkGoogleCallback();

            // Theme: version toggle
            $('.sc-version-option').on('click', this.handleVersionToggle.bind(this));

            // Theme: preset selection
            $(document).on('click', '.sc-theme-preset', this.handlePresetSelect.bind(this));

            // Theme: color input changes mark preset as custom
            $(document).on('input', '.sc-theme-color-input', this.handleThemeColorChange.bind(this));

            // Theme: position selection
            $(document).on('click', '.sc-position-option', this.handlePositionSelect.bind(this));
        },

        /**
         * Handle login method switch (password/code)
         */
        handleLoginMethodSwitch: function() {
            const method = $(this).data('method');

            $('.sc-login-method').removeClass('active');
            $(this).addClass('active');

            $('.sc-login-method-content').hide();
            $('#login-method-' + method).show();
        },

        /**
         * Handle tab switch (login/register)
         */
        handleTabSwitch: function() {
            const tab = $(this).data('tab');

            $('.sc-tab').removeClass('active');
            $(this).addClass('active');

            $('.sc-tab-content').hide();
            $('#tab-' + tab).show();
        },

        /**
         * Handle settings tab switch
         */
        handleSettingsTabSwitch: function() {
            const tab = $(this).data('settings-tab');

            $('.sc-settings-tab').removeClass('active');
            $(this).addClass('active');

            $('.sc-settings-tab-content').hide();
            $('#settings-tab-' + tab).show();
        },

        /**
         * Handle login form submission
         */
        handleLogin: function(e) {
            e.preventDefault();

            const $form = $(e.target);
            const $button = $form.find('button[type="submit"]');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Connecting...');
            this.hideErrors();

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_connect',
                    nonce: simcoAdmin.nonce,
                    email: $('#login-email').val(),
                    password: $('#login-password').val()
                },
                success: function(response) {
                    if (response.success) {
                        location.reload();
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Connection failed. Please try again.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle register form submission
         */
        handleRegister: function(e) {
            e.preventDefault();

            const $form = $(e.target);
            const $button = $form.find('button[type="submit"]');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Creating Account...');
            this.hideErrors();

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_register',
                    nonce: simcoAdmin.nonce,
                    email: $('#reg-email').val(),
                    password: $('#reg-password').val(),
                    company: $('#reg-company').val()
                },
                success: function(response) {
                    if (response.success) {
                        location.reload();
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Registration failed. Please try again.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle Google login
         */
        handleGoogleLogin: function() {
            if (simcoAdmin.googleAuthUrl) {
                window.location.href = simcoAdmin.googleAuthUrl;
            }
        },

        /**
         * Handle Google register
         */
        handleGoogleRegister: function() {
            if (simcoAdmin.googleRegisterUrl) {
                window.location.href = simcoAdmin.googleRegisterUrl;
            }
        },

        /**
         * Check for Google OAuth callback
         * The callback adds ?token=xxx&account=xxx to the URL
         */
        checkGoogleCallback: function() {
            const urlParams = new URLSearchParams(window.location.search);
            const token = urlParams.get('token');
            const accountJson = urlParams.get('account');

            if (token && accountJson) {
                // Google auth was successful, save the connection via AJAX
                try {
                    const account = JSON.parse(decodeURIComponent(accountJson));

                    $.ajax({
                        url: simcoAdmin.ajaxUrl,
                        method: 'POST',
                        data: {
                            action: 'simco_save_google_auth',
                            nonce: simcoAdmin.nonce,
                            token: token,
                            account: accountJson
                        },
                        success: function(response) {
                            // Clean URL and reload
                            window.history.replaceState({}, document.title, window.location.pathname + '?page=simple-commenter');
                            location.reload();
                        },
                        error: function() {
                            SC.showError('Failed to complete Google authentication.');
                        }
                    });
                } catch (e) {
                    SC.showError('Invalid authentication response.');
                }
            }
        },

        /**
         * Handle Open Dashboard (auto-login)
         */
        handleOpenDashboard: function() {
            const $button = $('#sc-open-dashboard');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Opening...');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_get_login_link',
                    nonce: simcoAdmin.nonce
                },
                success: function(response) {
                    if (response.success && response.data.url) {
                        window.open(response.data.url, '_blank');
                        $button.prop('disabled', false).text(originalText);
                    } else {
                        SC.showError(response.data?.message || 'Failed to get login link.');
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Failed to get login link.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle "Sign in as account owner" — start the verification consent flow,
         * open the SC verify page in a new tab, and poll for confirmation.
         */
        handleVerifyAsOwner: function() {
            const $button = $('#sc-verify-as-owner');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Opening...');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_start_owner_verify',
                    nonce: simcoAdmin.nonce
                }
            }).done(function(response) {
                if (!response.success || !response.data || !response.data.verifyUrl) {
                    SC.showError((response.data && response.data.message) || 'Failed to start verification.');
                    $button.prop('disabled', false).text(originalText);
                    return;
                }

                window.open(response.data.verifyUrl, '_blank');
                $button.text('Waiting for confirmation...');

                const code = response.data.code;
                let attempts = 0;
                const maxAttempts = 100; // ~5 minutes at 3s intervals
                const poll = setInterval(function() {
                    attempts++;
                    if (attempts > maxAttempts) {
                        clearInterval(poll);
                        $button.prop('disabled', false).text(originalText);
                        SC.showError('Verification timed out. Please try again.');
                        return;
                    }

                    $.ajax({
                        url: simcoAdmin.ajaxUrl,
                        method: 'POST',
                        data: {
                            action: 'simco_check_owner_verify',
                            nonce: simcoAdmin.nonce,
                            code: code
                        }
                    }).done(function(r) {
                        if (r && r.success && r.data && r.data.confirmed) {
                            clearInterval(poll);
                            window.location.reload();
                        }
                    });
                }, 3000);
            }).fail(function() {
                SC.showError('Failed to start verification.');
                $button.prop('disabled', false).text(originalText);
            });
        },

        /**
         * Handle Sync Current User (Connect to SimpleCommenter)
         */
        handleSyncCurrentUser: function() {
            const $button = $('#sc-sync-me');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Connecting...');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_sync_current_user',
                    nonce: simcoAdmin.nonce
                },
                success: function(response) {
                    if (response.success) {
                        // Reload page to show updated state
                        window.location.reload();
                    } else {
                        SC.showError(response.data?.message || 'Failed to connect to SimpleCommenter.');
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Failed to connect to SimpleCommenter.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle disconnect
         */
        handleDisconnect: function(e) {
            if (!confirm('Are you sure you want to disconnect? The widget will stop working on your site.')) {
                return;
            }

            const $button = $(e.target);
            const originalText = $button.text();
            $button.prop('disabled', true).text('Disconnecting...');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_disconnect',
                    nonce: simcoAdmin.nonce
                },
                success: function() {
                    location.reload();
                },
                error: function() {
                    SC.showError('Disconnect failed. Please try again.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle upgrade button click (auto-login and redirect to pricing)
         */
        handleUpgrade: function() {
            const $button = $('#sc-upgrade-btn');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Opening...');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_get_upgrade_link',
                    nonce: simcoAdmin.nonce
                },
                success: function(response) {
                    if (response.success && response.data.url) {
                        window.open(response.data.url, '_blank');
                        $button.prop('disabled', false).text(originalText);
                    } else {
                        SC.showError(response.data?.message || 'Failed to get upgrade link.');
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Failed to get upgrade link.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Load domains list
         */
        loadDomains: function() {
            const $container = $('#sc-domains-list');

            if (!$container.length) {
                return;
            }

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_get_domains',
                    nonce: simcoAdmin.nonce
                },
                success: function(response) {
                    if (response.success && response.data.domains && response.data.domains.length > 0) {
                        SC.renderDomains(response.data.domains);
                    } else if (response.success) {
                        // No projects - show "Add Domain" button
                        let html = '<p>No projects found. Create your first project:</p>';
                        html += '<button id="sc-add-domain" type="button" class="button button-primary">';
                        html += 'Add New Project';
                        html += '</button>';
                        $container.html(html);
                        // Bind add domain button
                        $('#sc-add-domain').on('click', SC.handleAddDomain.bind(SC));
                    } else {
                        // API error - show error at top and still show Add button
                        SC.showError(response.data?.message || 'Failed to load projects');
                        let html = '<p>Could not load existing projects. You can still create a new one:</p>';
                        html += '<button id="sc-add-domain" type="button" class="button button-primary">';
                        html += 'Add New Project';
                        html += '</button>';
                        $container.html(html);
                        $('#sc-add-domain').on('click', SC.handleAddDomain.bind(SC));
                    }
                },
                error: function() {
                    SC.showError('Failed to connect to SimpleCommenter API');
                    $container.html('<p>Connection failed. Please try again.</p>');
                }
            });
        },

        /**
         * Render domains list with matching domain first
         */
        renderDomains: function(domains) {
            const $container = $('#sc-domains-list');
            const currentDomain = $container.data('current-domain') || '';

            // Normalize current domain for comparison
            const normalizedCurrent = currentDomain.replace(/^www\./, '').toLowerCase();

            // Find matching domain and sort
            let matchingDomain = null;
            let otherDomains = [];

            domains.forEach(function(domain) {
                const domainHost = (domain.domain || '').replace(/^www\./, '').toLowerCase();
                if (domainHost && domainHost === normalizedCurrent) {
                    matchingDomain = domain;
                } else {
                    otherDomains.push(domain);
                }
            });

            // Build HTML - matching domain first as primary action
            let html = '';

            if (matchingDomain) {
                // Show matching domain as a highlighted button
                html += '<button type="button" class="sc-select-domain sc-domain-match" ';
                html += 'data-id="' + matchingDomain.id + '" ';
                html += 'data-project-id="' + matchingDomain.projectId + '" ';
                html += 'data-domain="' + (matchingDomain.domain || '') + '">';
                html += '<strong>' + (matchingDomain.projectName || matchingDomain.projectId);
                html += '<span class="sc-match-badge">Recommended</span></strong>';
                html += '<span>' + (matchingDomain.domain || 'No domain set') + '</span>';
                html += '</button>';

                // Add divider and "Add This Site" button
                html += '<div class="sc-or-divider"><span>or</span></div>';
                html += '<button id="sc-add-domain" type="button" class="button button-primary" style="margin-bottom: 16px;">';
                html += 'Add New Project';
                html += '</button>';

                // Show other domains if any
                if (otherDomains.length > 0) {
                    html += '<div class="sc-or-divider"><span>other projects</span></div>';
                    html += '<ul class="sc-domain-list">';
                    otherDomains.forEach(function(domain) {
                        html += '<li>';
                        html += '<button type="button" class="sc-select-domain" ';
                        html += 'data-id="' + domain.id + '" ';
                        html += 'data-project-id="' + domain.projectId + '" ';
                        html += 'data-domain="' + (domain.domain || '') + '">';
                        html += '<strong>' + (domain.projectName || domain.projectId) + '</strong>';
                        html += '<span>' + (domain.domain || 'No domain set') + '</span>';
                        html += '</button>';
                        html += '</li>';
                    });
                    html += '</ul>';
                }
            } else {
                // No matching domain - show "Add This Site" first
                html += '<button id="sc-add-domain" type="button" class="button button-primary" style="margin-bottom: 16px;">';
                html += 'Add New Project';
                html += '</button>';

                if (domains.length > 0) {
                    html += '<div class="sc-or-divider"><span>or select existing</span></div>';
                    html += '<ul class="sc-domain-list">';
                    domains.forEach(function(domain) {
                        html += '<li>';
                        html += '<button type="button" class="sc-select-domain" ';
                        html += 'data-id="' + domain.id + '" ';
                        html += 'data-project-id="' + domain.projectId + '" ';
                        html += 'data-domain="' + (domain.domain || '') + '">';
                        html += '<strong>' + (domain.projectName || domain.projectId) + '</strong>';
                        html += '<span>' + (domain.domain || 'No domain set') + '</span>';
                        html += '</button>';
                        html += '</li>';
                    });
                    html += '</ul>';
                }
            }

            $container.html(html);

            // Bind select events
            $('.sc-select-domain').on('click', function() {
                const $btn = $(this);
                const isMatch = $btn.hasClass('sc-domain-match');
                SC.selectDomain($btn.data('id'), $btn.data('project-id'), $btn.data('domain'), isMatch);
            });

            // Bind add domain button
            $('#sc-add-domain').on('click', SC.handleAddDomain.bind(SC));
        },

        /**
         * Load team members
         */
        loadMembers: function(showLoading) {
            const $container = $('#sc-members-list');

            if (!$container.length) {
                return;
            }

            // Show loading state (unless explicitly disabled)
            if (showLoading !== false) {
                $container.html('<div class="sc-loading"><span class="spinner is-active"></span> Loading team members...</div>');
            }

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_get_members',
                    nonce: simcoAdmin.nonce
                },
                success: function(response) {
                    if (response.success && response.data.members) {
                        SC.renderMembers(response.data.members);
                    } else {
                        $container.html('<p>No team members found.</p>');
                    }
                },
                error: function() {
                    $container.html('<p class="sc-error">Failed to load team members.</p>');
                }
            });
        },

        /**
         * Check if an email matches a WordPress user
         * @param {string} email - Email to check
         * @returns {object|null} - WordPress user info or null
         */
        getMatchingWpUser: function(email) {
            if (!simcoAdmin.wpUsers || !email) {
                return null;
            }
            const normalizedEmail = email.toLowerCase();
            return simcoAdmin.wpUsers.find(function(wpUser) {
                return wpUser.email === normalizedEmail;
            }) || null;
        },

        /**
         * Get WordPress badge HTML
         * @param {object} wpUser - WordPress user object
         * @returns {string} - Badge HTML
         */
        getWpBadgeHtml: function(wpUser) {
            if (!wpUser) return '';
            const roleName = wpUser.role.charAt(0).toUpperCase() + wpUser.role.slice(1).replace('_', ' ');
            return '<span class="sc-wp-badge" title="WordPress ' + roleName + '">WP</span>';
        },

        /**
         * Render members list
         */
        renderMembers: function(members) {
            const $container = $('#sc-members-list');

            if (!members.length) {
                $container.html('<p>No team members yet.</p>');
                return;
            }

            let html = '';

            members.forEach(function(member) {
                const isOwner = member.isOwner || member.role === 'owner';
                const wpUser = SC.getMatchingWpUser(member.email);
                html += '<div class="sc-member-item" data-id="' + member.id + '">';
                html += '<div class="sc-member-info">';
                html += '<span class="sc-member-name">' + (member.name || member.email);
                html += SC.getWpBadgeHtml(wpUser);
                html += '</span>';
                html += '<span class="sc-member-email">' + member.email + '</span>';
                html += '</div>';
                html += '<div class="sc-member-meta">';
                html += '<span class="sc-member-role ' + (isOwner ? 'owner' : '') + '">' + (isOwner ? 'Owner' : member.role) + '</span>';
                if (!isOwner) {
                    html += '<button type="button" class="sc-member-remove" data-id="' + member.id + '" title="Remove">';
                    html += '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" width="16" height="16"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>';
                    html += '</button>';
                }
                html += '</div>';
                html += '</div>';
            });

            $container.html(html);

            // Bind remove events
            $('.sc-member-remove').on('click', function() {
                SC.removeMember($(this).data('id'));
            });
        },

        /**
         * Load clients for current domain
         */
        loadClients: function(showLoading) {
            const $container = $('#sc-clients-list');

            if (!$container.length) {
                return;
            }

            // Show loading state (unless explicitly disabled)
            if (showLoading !== false) {
                $container.html('<div class="sc-loading"><span class="spinner is-active"></span> Loading clients...</div>');
            }

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_get_clients',
                    nonce: simcoAdmin.nonce
                },
                success: function(response) {
                    if (response.success && response.data.clients) {
                        SC.renderClients(response.data.clients);
                    } else {
                        $container.html('<p>No clients found.</p>');
                    }
                },
                error: function() {
                    $container.html('<p class="sc-error">Failed to load clients.</p>');
                }
            });
        },

        /**
         * Render clients list
         */
        renderClients: function(clients) {
            const $container = $('#sc-clients-list');

            if (!clients.length) {
                $container.html('<p>No clients yet.</p>');
                return;
            }

            let html = '';

            clients.forEach(function(client) {
                const wpUser = SC.getMatchingWpUser(client.email);
                html += '<div class="sc-client-item" data-id="' + client.id + '">';
                html += '<div class="sc-client-info">';
                html += '<span class="sc-client-name">' + (client.name || client.email);
                html += SC.getWpBadgeHtml(wpUser);
                html += '</span>';
                html += '<span class="sc-client-email">' + client.email + '</span>';
                html += '</div>';
                html += '<div class="sc-client-meta">';
                if (client.approved) {
                    html += '<span class="sc-client-status approved">Approved</span>';
                } else {
                    html += '<span class="sc-client-status pending">Pending</span>';
                }
                html += '</div>';
                html += '</div>';
            });

            $container.html(html);
        },

        /**
         * Handle add client
         */
        handleAddClient: function() {
            const email = $('#client-email').val();
            const name = $('#client-name').val();

            if (!email) {
                SC.showError('Email is required');
                return;
            }

            const $button = $('#sc-add-client');
            const $container = $('#sc-clients-list');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Adding...');
            $container.addClass('sc-loading-overlay');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_add_client',
                    nonce: simcoAdmin.nonce,
                    email: email,
                    name: name
                },
                success: function(response) {
                    if (response.success) {
                        // Clear form
                        $('#client-email').val('');
                        $('#client-name').val('');
                        // Reload clients
                        SC.loadClients();
                        $button.prop('disabled', false).text(originalText);
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                        $container.removeClass('sc-loading-overlay');
                    }
                },
                error: function() {
                    SC.showError('Failed to add client.');
                    $button.prop('disabled', false).text(originalText);
                    $container.removeClass('sc-loading-overlay');
                }
            });
        },

        /**
         * Handle add member
         */
        handleAddMember: function() {
            const email = $('#member-email').val();
            const name = $('#member-name').val();
            const role = $('#member-role').val();

            if (!email) {
                SC.showError('Email is required');
                return;
            }

            const $button = $('#sc-add-member');
            const $container = $('#sc-members-list');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Adding...');

            // Show loading on members list
            $container.addClass('sc-loading-overlay');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_add_member',
                    nonce: simcoAdmin.nonce,
                    email: email,
                    name: name,
                    role: role
                },
                success: function(response) {
                    if (response.success) {
                        // Clear form
                        $('#member-email').val('');
                        $('#member-name').val('');
                        $('#member-role').val('team');
                        // Reload members (will remove loading state)
                        SC.loadMembers();
                        $button.prop('disabled', false).text(originalText);
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                        $container.removeClass('sc-loading-overlay');
                    }
                },
                error: function() {
                    SC.showError('Failed to add member.');
                    $button.prop('disabled', false).text(originalText);
                    $container.removeClass('sc-loading-overlay');
                }
            });
        },

        /**
         * Remove a member
         */
        removeMember: function(memberId) {
            if (!confirm('Are you sure you want to remove this team member?')) {
                return;
            }

            const $container = $('#sc-members-list');
            const $memberItem = $container.find('.sc-member-item[data-id="' + memberId + '"]');

            // Show loading state on the member being removed
            $memberItem.addClass('sc-removing');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_remove_member',
                    nonce: simcoAdmin.nonce,
                    memberId: memberId
                },
                success: function(response) {
                    if (response.success) {
                        SC.loadMembers();
                    } else {
                        SC.showError(response.data.message);
                        $memberItem.removeClass('sc-removing');
                    }
                },
                error: function() {
                    SC.showError('Failed to remove member.');
                    $memberItem.removeClass('sc-removing');
                }
            });
        },

        /**
         * Handle save sync settings
         */
        handleSaveSyncSettings: function() {
            if (simcoAdmin.tier === 'solo') {
                SC.showError('Auto-sync is not available on the Solo plan. WordPress administrators have admin access to this site — admin-access users are synced as team members, but Solo only supports 1 member (you). Upgrade to add more team members.');
                return;
            }
            const autoSync = $('#sc-auto-sync-team').is(':checked');

            const $button = $('#sc-save-sync');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Saving...');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_save_sync_settings',
                    nonce: simcoAdmin.nonce,
                    autoSync: autoSync.toString()
                },
                success: function(response) {
                    if (response.success) {
                        $button.text('Saved!');
                        setTimeout(function() {
                            $button.prop('disabled', false).text(originalText);
                        }, 2000);
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Failed to save sync settings.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle Sync Now - sync all WordPress users to SimpleCommenter
         */
        handleSyncNow: function() {
            if (simcoAdmin.tier === 'solo') {
                SC.showError('Sync is not available on the Solo plan. WordPress administrators have admin access to this site — admin-access users are synced as team members, but Solo only supports 1 member (you). Upgrade to add more team members.');
                return;
            }
            const $button = $('#sc-sync-now');
            const $status = $('#sc-sync-status');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Syncing...');
            $status.text('').removeClass('success error');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_sync_all_users',
                    nonce: simcoAdmin.nonce
                },
                success: function(response) {
                    if (response.success) {
                        const data = response.data;
                        let statusMsg = data.synced + ' synced';
                        if (data.skipped > 0) {
                            statusMsg += ', ' + data.skipped + ' skipped';
                        }
                        if (data.errors > 0) {
                            statusMsg += ', ' + data.errors + ' errors';
                            // Log error details to console for debugging
                            if (data.errorDetails && data.errorDetails.length > 0) {
                                console.group('SimpleCommenter Sync Errors');
                                data.errorDetails.forEach(function(err) {
                                    console.error(err.email + ': ' + err.error);
                                });
                                console.groupEnd();

                                // Show all errors in an alert below the status
                                let errorList = '<div class="sc-sync-errors">';
                                errorList += '<strong>Sync errors:</strong><ul>';
                                data.errorDetails.forEach(function(err) {
                                    errorList += '<li>' + SC.escapeHtml(err.email) + ': ' + SC.escapeHtml(err.error) + '</li>';
                                });
                                errorList += '</ul></div>';

                                // Show errors after the sync box
                                $('.sc-sync-errors').remove(); // Remove any existing error list
                                $('.sc-sync-box').after(errorList);
                            }
                        } else {
                            // Clear any previous error list on success
                            $('.sc-sync-errors').remove();
                        }
                        $status.text(statusMsg).addClass(data.errors > 0 ? 'error' : 'success');

                        // Reload members and clients lists
                        SC.loadMembers();
                        SC.loadClients();
                    } else {
                        $status.text(response.data.message || 'Sync failed').addClass('error');
                    }
                    $button.prop('disabled', false).text(originalText);
                },
                error: function() {
                    $status.text('Sync failed').addClass('error');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle save admin roles
         */
        handleSaveAdminRoles: function(e) {
            e.preventDefault();

            const $form = $(e.target);
            const $button = $form.find('button[type="submit"]');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Saving...');

            // Get all checked roles (excluding disabled administrator which is always included)
            const roles = [];
            $form.find('input[name="admin_roles[]"]:checked').each(function() {
                roles.push($(this).val());
            });

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_save_admin_roles',
                    nonce: simcoAdmin.nonce,
                    roles: JSON.stringify(roles)
                },
                success: function(response) {
                    if (response.success) {
                        $button.text('Saved!');
                        setTimeout(function() {
                            $button.prop('disabled', false).text(originalText);
                        }, 2000);
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Failed to save admin roles.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Show/hide sub-sections based on selected access mode
         */
        updateAccessSubSections: function() {
            var mode = $('input[name="accessMode"]:checked').val();
            $('#sc-visibility-section').toggle(mode === 'wp_users');
            $('#sc-client-registration-section').toggle(mode === 'sc_login');
        },

        /**
         * Save access preference during onboarding (after domain selection)
         */
        saveAccessPreference: function(mode) {
            var $button = $('#sc-save-onboarding-access');
            $button.prop('disabled', true).text('Saving...');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_save_access_mode',
                    nonce: simcoAdmin.nonce,
                    accessMode: mode
                },
                success: function() {
                    location.reload();
                },
                error: function() {
                    location.reload();
                }
            });
        },

        /**
         * Post-registration onboarding wizard
         */
        onbCurrentStep: 0,

        onbShowStep: function(step) {
            var total = $('.sc-onboarding .sc-onb-step').length;
            step = Math.max(0, Math.min(step, total - 1));
            this.onbCurrentStep = step;

            $('.sc-onboarding .sc-onb-step').hide();
            $('.sc-onboarding .sc-onb-step[data-onb-step="' + step + '"]').show();
            $('.sc-onboarding .sc-onb-dot').removeClass('active done');
            $('.sc-onboarding .sc-onb-dot').each(function() {
                var i = parseInt($(this).data('onb-dot'), 10);
                if (i < step) {
                    $(this).addClass('done');
                } else if (i === step) {
                    $(this).addClass('active');
                }
            });
        },

        onbComplete: function(skipped) {
            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_complete_onboarding',
                    nonce: simcoAdmin.nonce,
                    skipped: skipped ? 'true' : 'false'
                },
                complete: function() {
                    location.reload();
                }
            });
        },

        onbSkip: function() {
            this.onbComplete(true);
        },

        onbFinish: function() {
            var $button = $('#sc-onb-finish');
            $button.prop('disabled', true).text('Finishing...');
            this.onbComplete(false);
        },

        onbSaveAccess: function() {
            var $button = $('#sc-onb-save-access');
            var originalText = $button.text();
            var mode = $('input[name="wizardAccessMode"]:checked').val() || 'wp_users';

            $button.prop('disabled', true).text('Saving...');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_save_access_mode',
                    nonce: simcoAdmin.nonce,
                    accessMode: mode
                },
                success: function(response) {
                    $button.prop('disabled', false).text(originalText);
                    if (response.success) {
                        SC.onbShowStep(SC.onbCurrentStep + 1);
                    } else {
                        SC.showError(response.data?.message || 'Failed to save access settings.');
                    }
                },
                error: function() {
                    SC.showError('Failed to save access settings.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        onbSaveSync: function() {
            var $button = $('#sc-onb-save-sync');
            var originalText = $button.text();
            var $checkbox = $('#sc-onb-auto-sync');

            // Solo plan: checkbox is disabled, nothing to save — just advance
            if ($checkbox.is(':disabled')) {
                SC.onbShowStep(SC.onbCurrentStep + 1);
                return;
            }

            $button.prop('disabled', true).text('Saving...');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_save_sync_settings',
                    nonce: simcoAdmin.nonce,
                    autoSync: $checkbox.is(':checked').toString()
                },
                success: function(response) {
                    $button.prop('disabled', false).text(originalText);
                    if (response.success) {
                        SC.onbShowStep(SC.onbCurrentStep + 1);
                    } else {
                        SC.showError(response.data?.message || 'Failed to save sync settings.');
                    }
                },
                error: function() {
                    SC.showError('Failed to save sync settings.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        onbSyncAll: function() {
            var $button = $('#sc-onb-sync-all');
            var $status = $('#sc-onb-sync-status');
            var originalText = $button.text();

            $button.prop('disabled', true).text('Syncing...');
            $status.text('').removeClass('success error');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_sync_all_users',
                    nonce: simcoAdmin.nonce
                },
                success: function(response) {
                    if (response.success) {
                        var data = response.data;
                        var statusMsg = data.synced + ' synced';
                        if (data.skipped > 0) {
                            statusMsg += ', ' + data.skipped + ' skipped';
                        }
                        if (data.errors > 0) {
                            statusMsg += ', ' + data.errors + ' errors';
                        }
                        $status.text(statusMsg).addClass(data.errors > 0 ? 'error' : 'success');
                    } else {
                        $status.text(response.data?.message || 'Sync failed').addClass('error');
                    }
                    $button.prop('disabled', false).text(originalText);
                },
                error: function() {
                    $status.text('Sync failed').addClass('error');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        onbOpenInvite: function() {
            this.onbOpenDashboardLink($('#sc-onb-open-invite'), '/app/members');
        },

        onbOpenDashboard: function() {
            this.onbOpenDashboardLink($('#sc-onb-open-dashboard'), null);
        },

        onbOpenDashboardLink: function($button, redirect) {
            var originalHtml = $button.html();
            var data = {
                action: 'simco_get_login_link',
                nonce: simcoAdmin.nonce
            };
            if (redirect) {
                data.redirect = redirect;
            }

            $button.prop('disabled', true).text('Opening...');

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: data,
                success: function(response) {
                    if (response.success && response.data.url) {
                        window.open(response.data.url, '_blank');
                    } else {
                        SC.showError(response.data?.message || 'Failed to get login link.');
                    }
                    $button.prop('disabled', false).html(originalHtml);
                },
                error: function() {
                    SC.showError('Failed to get login link.');
                    $button.prop('disabled', false).html(originalHtml);
                }
            });
        },

        /**
         * Handle save access mode (the main radio selector)
         */
        handleSaveAccessMode: function() {
            const $button = $('#sc-save-access');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Saving...');

            var mode = $('input[name="accessMode"]:checked').val();

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_save_access_mode',
                    nonce: simcoAdmin.nonce,
                    accessMode: mode
                },
                success: function(response) {
                    if (response.success) {
                        $button.text('Saved!');
                        setTimeout(function() {
                            $button.prop('disabled', false).text(originalText);
                        }, 2000);
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Failed to save access settings.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle save client access (registration mode)
         */
        handleSaveClientAccess: function() {
            const $button = $('#sc-save-client-access');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Saving...');

            var settings = {
                clientAccess: $('input[name="clientAccess"]:checked').val() || 'open'
            };

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_save_settings',
                    nonce: simcoAdmin.nonce,
                    settings: JSON.stringify(settings)
                },
                success: function(response) {
                    if (response.success) {
                        $button.text('Saved!');
                        setTimeout(function() {
                            $button.prop('disabled', false).text(originalText);
                        }, 2000);
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Failed to save registration settings.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Select a domain
         */
        selectDomain: function(domainId, projectId, projectDomain, skipWarning) {
            const $buttons = $('.sc-select-domain');
            const $container = $('#sc-domains-list');
            const currentDomain = ($container.data('current-domain') || '').toLowerCase().replace(/^www\./, '');
            const targetDomain = (projectDomain || '').toLowerCase().replace(/^www\./, '');

            // Check for domain mismatch and show warning (unless skipWarning is true)
            if (!skipWarning && targetDomain && currentDomain && targetDomain !== currentDomain) {
                const confirmMsg = 'Warning: This project\'s domain (' + projectDomain + ') doesn\'t match your WordPress site (' + $container.data('current-domain') + ').\n\n' +
                    'This is useful for staging sites that want to use the same project as production.\n\n' +
                    'Continue anyway?';
                if (!confirm(confirmMsg)) {
                    return;
                }
            }

            // Show loading state
            $buttons.prop('disabled', true);
            $container.addClass('sc-loading-overlay');

            // Add loading indicator
            if (!$container.find('.sc-selecting-loader').length) {
                $container.append('<div class="sc-selecting-loader"><span class="spinner is-active"></span> Selecting project...</div>');
            }

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_select_domain',
                    nonce: simcoAdmin.nonce,
                    domainId: domainId,
                    projectId: projectId
                },
                success: function(response) {
                    if (response.success) {
                        // Show access preference step if available (onboarding)
                        var $accessPref = $('#sc-access-preference');
                        if ($accessPref.length) {
                            $container.closest('.sc-card').hide();
                            $accessPref.show();
                        } else {
                            location.reload();
                        }
                    } else {
                        SC.showError(response.data.message);
                        $buttons.prop('disabled', false);
                        $container.removeClass('sc-loading-overlay');
                        $container.find('.sc-selecting-loader').remove();
                    }
                },
                error: function() {
                    SC.showError('Failed to select project.');
                    $buttons.prop('disabled', false);
                    $container.removeClass('sc-loading-overlay');
                    $container.find('.sc-selecting-loader').remove();
                }
            });
        },

        /**
         * Handle add domain - show form for domain input
         */
        handleAddDomain: function() {
            const $button = $('#sc-add-domain');
            const $container = $('#sc-domains-list');

            // Check if form already exists
            if ($('#sc-add-domain-form').length) {
                return;
            }

            // Create inline form for domain input
            let formHtml = '<div id="sc-add-domain-form" class="sc-add-domain-form" style="margin-top: 12px; padding: 16px; background: #f9f9f9; border: 1px solid #ddd; border-radius: 4px;">';
            formHtml += '<p style="margin-top: 0; margin-bottom: 12px;"><strong>Add New Project</strong></p>';
            formHtml += '<label for="sc-new-domain-url" style="display: block; margin-bottom: 4px; font-weight: 500;">Domain URL</label>';
            formHtml += '<p class="description" style="margin-bottom: 8px; color: #666;">Enter your site URL. You can include a path for subdirectory projects (e.g., example.com/project1)</p>';
            formHtml += '<input type="text" id="sc-new-domain-url" value="' + (simcoAdmin.siteUrl || '') + '" placeholder="example.com or example.com/myproject" style="width: 100%; margin-bottom: 12px;" />';
            formHtml += '<label for="sc-new-project-name" style="display: block; margin-bottom: 4px; font-weight: 500;">Project Name</label>';
            formHtml += '<input type="text" id="sc-new-project-name" value="' + (simcoAdmin.siteName || 'My WordPress Site') + '" placeholder="Project name" style="width: 100%; margin-bottom: 12px;" />';
            formHtml += '<div style="display: flex; gap: 8px;">';
            formHtml += '<button type="button" id="sc-submit-add-domain" class="button button-primary">Create Project</button>';
            formHtml += '<button type="button" id="sc-cancel-add-domain" class="button">Cancel</button>';
            formHtml += '</div>';
            formHtml += '<div id="sc-add-domain-error" class="sc-error" style="display: none; margin-top: 12px; color: #d63638;"></div>';
            formHtml += '</div>';

            // Insert form after button
            $button.after(formHtml);
            $button.hide();

            // Focus domain input
            $('#sc-new-domain-url').focus().select();

            // Bind submit
            $('#sc-submit-add-domain').on('click', SC.submitAddDomain.bind(SC));

            // Bind cancel
            $('#sc-cancel-add-domain').on('click', function() {
                $('#sc-add-domain-form').remove();
                $button.show();
            });

            // Submit on Enter key
            $('#sc-new-domain-url, #sc-new-project-name').on('keypress', function(e) {
                if (e.which === 13) {
                    SC.submitAddDomain();
                }
            });
        },

        /**
         * Submit add domain form
         */
        submitAddDomain: function() {
            const $form = $('#sc-add-domain-form');
            const $button = $('#sc-submit-add-domain');
            const $errorEl = $('#sc-add-domain-error');
            const $container = $('#sc-domains-list');

            const domainUrl = $('#sc-new-domain-url').val().trim();
            const projectName = $('#sc-new-project-name').val().trim();

            // Validate
            if (!domainUrl) {
                $errorEl.text('Please enter a domain URL.').show();
                return;
            }
            if (!projectName) {
                $errorEl.text('Please enter a project name.').show();
                return;
            }

            $button.prop('disabled', true).text('Creating...');
            $errorEl.hide();

            // Show loading overlay
            $container.addClass('sc-loading-overlay');
            if (!$container.find('.sc-selecting-loader').length) {
                $container.append('<div class="sc-selecting-loader"><span class="spinner is-active"></span> Creating project...</div>');
            }

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_add_domain',
                    nonce: simcoAdmin.nonce,
                    projectName: projectName,
                    domain: domainUrl
                },
                success: function(response) {
                    if (response.success) {
                        // Select the newly created domain
                        SC.selectDomain(response.data.id, response.data.projectId);
                    } else {
                        // Show error
                        $errorEl.text(response.data.message || 'Failed to create project.').show();
                        $button.prop('disabled', false).text('Create Project');
                        $container.removeClass('sc-loading-overlay');
                        $container.find('.sc-selecting-loader').remove();
                    }
                },
                error: function() {
                    $errorEl.text('Failed to add project. Please try again.').show();
                    $button.prop('disabled', false).text('Create Project');
                    $container.removeClass('sc-loading-overlay');
                    $container.find('.sc-selecting-loader').remove();
                }
            });
        },

        /**
         * Initialize theme UI state
         */
        initThemeUI: function() {
            var $versionInput = $('[name="modeboxVersion"]');
            if (!$versionInput.length) return;
            this.updateThemeVisibility(isPillVersion($versionInput.val()));
        },

        /**
         * Handle modebox version toggle
         */
        handleVersionToggle: function(e) {
            var $btn = $(e.currentTarget);
            var version = $btn.data('version');

            $('.sc-version-option').removeClass('active');
            $btn.addClass('active');
            $('[name="modeboxVersion"]').val(version);

            var isV6 = isPillVersion(version);
            this.updateThemeVisibility(isV6);

            // If switching to classic and a side position is selected, reset to bottom-right
            if (!isV6) {
                var currentPos = $('[name="modalPosition"]').val();
                if (currentPos && currentPos.indexOf('side-') === 0) {
                    $('[name="modalPosition"]').val('bottom-right');
                    $('[name="modalAlign"]').val(0);
                    $('.sc-position-option').removeClass('active');
                    $('.sc-position-option[data-position="bottom-right"]').addClass('active');
                }
            }
        },

        /**
         * Update visibility of V6-only elements
         */
        updateThemeVisibility: function(isV6) {
            if (isV6) {
                $('.sc-v6-only').show();
                $('.sc-v1-only').hide();
                $('.sc-theme-preset').show();
                $('#sc-color-label').text('Color Tokens');
            } else {
                $('.sc-v6-only').hide();
                $('.sc-v1-only').show();
                CLASSIC_HIDDEN_PRESETS.forEach(function(id) {
                    $('.sc-theme-preset[data-preset="' + id + '"]').hide();
                });
                // If hidden preset was active, deselect
                var activePreset = $('[name="theme[themePreset]"]').val();
                if (CLASSIC_HIDDEN_PRESETS.indexOf(activePreset) !== -1) {
                    $('[name="theme[themePreset]"]').val('custom');
                    $('.sc-theme-preset').removeClass('active');
                }
                $('#sc-color-label').text('Colors');
            }
        },

        /**
         * Handle preset selection
         */
        handlePresetSelect: function(e) {
            var $btn = $(e.currentTarget);
            var presetId = $btn.data('preset');
            var preset = THEME_PRESETS[presetId];
            if (!preset) return;

            // Update all color inputs
            $('[name="theme[primary]"]').val(preset.primary);
            $('[name="theme[text]"]').val(preset.text);
            $('[name="theme[border]"]').val(preset.border);
            $('[name="theme[background]"]').val(preset.background);
            $('[name="theme[iconStroke]"]').val(preset.iconStroke);

            // For classic, derive overlay from primary
            var isV6 = isPillVersion($('[name="modeboxVersion"]').val());
            if (!isV6) {
                $('[name="theme[overlay]"]').val(preset.primary);
            }

            // Update active state
            $('.sc-theme-preset').removeClass('active');
            $btn.addClass('active');
            $('[name="theme[themePreset]"]').val(presetId);
        },

        /**
         * Handle color input change - mark preset as custom
         */
        handleThemeColorChange: function() {
            $('[name="theme[themePreset]"]').val('custom');
            $('.sc-theme-preset').removeClass('active');
        },

        /**
         * Handle position selection
         */
        handlePositionSelect: function(e) {
            var $btn = $(e.currentTarget);
            var position = $btn.data('position');

            $('.sc-position-option').removeClass('active');
            $btn.addClass('active');
            $('[name="modalPosition"]').val(position);
            $('[name="modalAlign"]').val(POSITION_TO_ALIGN[position] || 0);
        },

        /**
         * Handle save settings
         */
        handleSaveSettings: function(e) {
            e.preventDefault();

            const $form = $(e.target);
            const $button = $form.find('button[type="submit"]');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Saving...');

            // Build settings object
            var modeboxVersion = $form.find('[name="modeboxVersion"]').val() || 'v1';
            var modalPosition = $form.find('[name="modalPosition"]').val() || 'bottom-right';
            var isV6 = isPillVersion(modeboxVersion);

            var theme = {
                primary: $form.find('[name="theme[primary]"]').val(),
                text: $form.find('[name="theme[text]"]').val() || '#222222',
                border: $form.find('[name="theme[border]"]').val() || '#E1E1E1',
                background: $form.find('[name="theme[background]"]').val() || '#ffffff',
                iconStroke: $form.find('[name="theme[iconStroke]"]').val() || '#222222',
                themePreset: $form.find('[name="theme[themePreset]"]').val() || 'custom'
            };
            // Include overlay for classic
            if (!isV6) {
                theme.overlay = $form.find('[name="theme[overlay]"]').val() || '#4098D7';
            }

            const settings = {
                projectName: $form.find('[name="projectName"]').val(),
                domain: $form.find('[name="domain"]').val(),
                active: $form.find('[name="active"]').is(':checked'),
                theme: theme,
                modeboxVersion: modeboxVersion,
                modalPosition: modalPosition,
                modalAlign: parseInt($form.find('[name="modalAlign"]').val(), 10) || 0,
                emailNotifications: $form.find('[name="emailNotifications"]').is(':checked'),
                emailFrequency: $form.find('[name="emailFrequency"]').val(),
                drawing: $form.find('[name="drawing"]').is(':checked'),
                screenshots: $form.find('[name="screenshots"]').is(':checked'),
                uploads: $form.find('[name="uploads"]').is(':checked'),
                minimized: $form.find('[name="minimized"]').is(':checked')
            };

            // Store original domain to check if it changed
            const originalDomain = simcoAdmin.projectDomain || '';
            const newDomain = settings.domain || '';

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_save_settings',
                    nonce: simcoAdmin.nonce,
                    settings: JSON.stringify(settings)
                },
                success: function(response) {
                    if (response.success) {
                        // Reload page if domain or project name changed to update header
                        if (originalDomain !== newDomain || response.data?.reloadRequired) {
                            location.reload();
                            return;
                        }
                        $button.text('Saved!');
                        setTimeout(function() {
                            $button.prop('disabled', false).text(originalText);
                        }, 2000);
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Failed to save settings.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle save roles
         */
        handleSaveRoles: function(e) {
            e.preventDefault();

            const $form = $(e.target);
            const $button = $form.find('button[type="submit"]');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Saving...');

            // Get all checked roles
            const roles = [];
            $form.find('input[name="roles[]"]:checked').each(function() {
                roles.push($(this).val());
            });

            // Get total number of role checkboxes
            const totalRoles = $form.find('input[name="roles[]"]').length;

            // If all roles are selected, send empty array (means "everyone")
            const rolesToSave = (roles.length === totalRoles) ? [] : roles;

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_save_roles',
                    nonce: simcoAdmin.nonce,
                    roles: JSON.stringify(rolesToSave)
                },
                success: function(response) {
                    if (response.success) {
                        $button.text('Saved!');
                        setTimeout(function() {
                            $button.prop('disabled', false).text(originalText);
                        }, 2000);
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Failed to save role settings.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle change project
         */
        handleChangeProject: function() {
            // Clear project selection and reload
            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_select_domain',
                    nonce: simcoAdmin.nonce,
                    domainId: '',
                    projectId: ''
                },
                complete: function() {
                    location.reload();
                }
            });
        },

        /**
         * Store email for code verification
         */
        codeLoginEmail: '',

        /**
         * Handle send code form submission
         */
        handleSendCode: function(e) {
            e.preventDefault();

            const $form = $(e.target);
            const $button = $form.find('button[type="submit"]');
            const originalText = $button.text();
            const email = $('#code-email').val();

            $button.prop('disabled', true).text('Sending...');
            this.hideErrors();

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_send_login_code',
                    nonce: simcoAdmin.nonce,
                    email: email
                },
                success: function(response) {
                    if (response.success) {
                        // Store email and show code entry step
                        SC.codeLoginEmail = email;
                        $('#code-sent-email').text(email);
                        $('#code-step-email').hide();
                        $('#code-step-verify').show();
                        $('#login-code').val('').focus();
                    } else {
                        SC.showError(response.data.message);
                    }
                    $button.prop('disabled', false).text(originalText);
                },
                error: function() {
                    SC.showError('Failed to send code. Please try again.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle verify code form submission
         */
        handleVerifyCode: function(e) {
            e.preventDefault();

            const $form = $(e.target);
            const $button = $form.find('button[type="submit"]');
            const originalText = $button.text();
            const code = $('#login-code').val();

            if (!SC.codeLoginEmail) {
                SC.showError('Please enter your email first.');
                return;
            }

            $button.prop('disabled', true).text('Verifying...');
            this.hideErrors();

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_verify_login_code',
                    nonce: simcoAdmin.nonce,
                    email: SC.codeLoginEmail,
                    code: code
                },
                success: function(response) {
                    if (response.success) {
                        location.reload();
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Verification failed. Please try again.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle resend code
         */
        handleResendCode: function() {
            if (!SC.codeLoginEmail) {
                // Go back to email step
                $('#code-step-verify').hide();
                $('#code-step-email').show();
                return;
            }

            const $button = $('#sc-resend-code');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Sending...');
            this.hideErrors();

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_send_login_code',
                    nonce: simcoAdmin.nonce,
                    email: SC.codeLoginEmail
                },
                success: function(response) {
                    if (response.success) {
                        $button.text('Sent!');
                        $('#login-code').val('').focus();
                        setTimeout(function() {
                            $button.prop('disabled', false).text(originalText);
                        }, 2000);
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Failed to resend code.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle register method switch (password/code)
         */
        handleRegisterMethodSwitch: function() {
            const method = $(this).data('method');

            $('.sc-register-method').removeClass('active');
            $(this).addClass('active');

            $('.sc-register-method-content').hide();
            $('#register-method-' + method).show();
        },

        /**
         * Store registration data for code verification
         */
        codeRegEmail: '',
        codeRegCompany: '',

        /**
         * Handle send registration code form submission
         */
        handleSendRegCode: function(e) {
            e.preventDefault();

            const $form = $(e.target);
            const $button = $form.find('button[type="submit"]');
            const originalText = $button.text();
            const email = $('#reg-code-email').val();
            const company = $('#reg-code-company').val();

            if (!email || !company) {
                SC.showError('Email and company name are required');
                return;
            }

            $button.prop('disabled', true).text('Sending...');
            this.hideErrors();

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_send_register_code',
                    nonce: simcoAdmin.nonce,
                    email: email
                },
                success: function(response) {
                    if (response.success) {
                        // Store email and company for verification step
                        SC.codeRegEmail = email;
                        SC.codeRegCompany = company;
                        $('#reg-code-sent-email').text(email);
                        $('#reg-code-step-email').hide();
                        $('#reg-code-step-verify').show();
                        $('#reg-verify-code').val('').focus();
                    } else {
                        SC.showError(response.data.message);
                    }
                    $button.prop('disabled', false).text(originalText);
                },
                error: function() {
                    SC.showError('Failed to send code. Please try again.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle verify registration code form submission
         */
        handleVerifyRegCode: function(e) {
            e.preventDefault();

            const $form = $(e.target);
            const $button = $form.find('button[type="submit"]');
            const originalText = $button.text();
            const code = $('#reg-verify-code').val();

            if (!SC.codeRegEmail || !SC.codeRegCompany) {
                SC.showError('Please enter your email first.');
                return;
            }

            $button.prop('disabled', true).text('Creating Account...');
            this.hideErrors();

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_verify_register_code',
                    nonce: simcoAdmin.nonce,
                    email: SC.codeRegEmail,
                    code: code,
                    company: SC.codeRegCompany
                },
                success: function(response) {
                    if (response.success) {
                        location.reload();
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Registration failed. Please try again.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle resend registration code
         */
        handleResendRegCode: function() {
            if (!SC.codeRegEmail) {
                // Go back to email step
                $('#reg-code-step-verify').hide();
                $('#reg-code-step-email').show();
                return;
            }

            const $button = $('#sc-reg-resend-code');
            const originalText = $button.text();

            $button.prop('disabled', true).text('Sending...');
            this.hideErrors();

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_send_register_code',
                    nonce: simcoAdmin.nonce,
                    email: SC.codeRegEmail
                },
                success: function(response) {
                    if (response.success) {
                        $button.text('Sent!');
                        $('#reg-verify-code').val('').focus();
                        setTimeout(function() {
                            $button.prop('disabled', false).text(originalText);
                        }, 2000);
                    } else {
                        SC.showError(response.data.message);
                        $button.prop('disabled', false).text(originalText);
                    }
                },
                error: function() {
                    SC.showError('Failed to resend code.');
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Show error message (as alert at top if connected, or inline if not)
         */
        showError: function(message) {
            // Try to show in global alert first (for connected state)
            const $globalAlert = $('#sc-global-alert');
            if ($globalAlert.length) {
                $globalAlert.text(message).show();
                // Scroll to top
                $('html, body').animate({
                    scrollTop: $globalAlert.offset().top - 20
                }, 300);
                return;
            }

            // Fallback to connect error (for login/register state)
            const $error = $('#sc-connect-error, #sc-global-error').first();
            $error.text(message).show();

            // Scroll to error
            $('html, body').animate({
                scrollTop: $error.offset().top - 50
            }, 300);
        },

        /**
         * Hide all error messages
         */
        hideErrors: function() {
            $('#sc-connect-error, #sc-global-error, #sc-global-alert').hide();
        },

        // ========================================
        // COMMENTS FUNCTIONALITY
        // ========================================

        /**
         * Comments state
         */
        commentsData: {
            comments: [],
            statusCounts: {},
            enabledStatuses: [],
            slugs: [],
            currentStatus: 'todo',
            currentPriority: '',
            currentSlug: '',
            offset: 0,
            limit: 20,
            total: 0,
            filtered: 0
        },

        /**
         * Initialize comments
         */
        initComments: function() {
            // Only init if comments tab exists
            if (!$('#settings-tab-comments').length) {
                return;
            }

            // Bind comment-related events
            $('#sc-priority-filter').on('change', this.handlePriorityFilter.bind(this));
            $('#sc-slug-filter').on('change', this.handleSlugFilter.bind(this));
            $('#sc-load-more').on('click', this.loadMoreComments.bind(this));

            // Load initial comments
            this.loadComments();
        },

        /**
         * Load comments from API
         */
        loadComments: function(append) {
            const self = this;

            if (!append) {
                this.commentsData.offset = 0;
                $('#sc-comments-list').html('<div class="sc-comments-loading"><span class="spinner is-active"></span> Loading comments...</div>');
            }

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                timeout: 30000,
                data: {
                    action: 'simco_get_comments',
                    nonce: simcoAdmin.nonce,
                    status: this.commentsData.currentStatus,
                    limit: this.commentsData.limit,
                    offset: this.commentsData.offset
                },
                success: function(response) {
                    if (response.success) {
                        self.commentsData.statusCounts = response.data.statusCounts || {};
                        self.commentsData.enabledStatuses = response.data.enabledStatuses || [];
                        self.commentsData.slugs = response.data.slugs || [];
                        self.commentsData.total = response.data.total || 0;
                        self.commentsData.filtered = response.data.filtered || 0;

                        if (append) {
                            self.commentsData.comments = self.commentsData.comments.concat(response.data.comments || []);
                        } else {
                            self.commentsData.comments = response.data.comments || [];
                        }

                        self.renderStatusTabs();
                        self.renderSlugFilter();
                        self.renderComments();
                        self.updatePagination();

                        // Mark comments as seen (update last seen count)
                        self.markCommentsAsSeen();
                    } else {
                        $('#sc-comments-list').html('<div class="sc-comments-empty"><p>' + (response.data?.message || 'Failed to load comments') + '</p></div>');
                    }
                },
                error: function(xhr, status, error) {
                    console.error('Comments load error:', status, error);
                    $('#sc-comments-list').html('<div class="sc-comments-empty"><p>Failed to load comments. Please try again.</p></div>');
                }
            });
        },

        /**
         * Mark comments as seen (update last seen todo count)
         */
        markCommentsAsSeen: function() {
            const todoCount = this.commentsData.statusCounts['todo'] || 0;

            // Silently update the last seen count
            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: {
                    action: 'simco_mark_comments_seen',
                    nonce: simcoAdmin.nonce,
                    todoCount: todoCount
                },
                success: function() {
                    // Update the menu badge in the sidebar (remove it)
                    const $menuItem = $('#adminmenu .toplevel_page_simple-commenter .awaiting-mod');
                    if ($menuItem.length) {
                        $menuItem.remove();
                    }
                }
            });
        },

        /**
         * Render status tabs with counts
         */
        renderStatusTabs: function() {
            const statuses = this.commentsData.enabledStatuses.length > 0
                ? this.commentsData.enabledStatuses
                : ['todo', 'review', 'done'];  // Match schema default

            const statusLabels = {
                'todo': 'To Do',
                'in_progress': 'In Progress',
                'review': 'Review',
                'rework': 'Rework',
                'on_hold': 'On Hold',
                'blocked': 'Blocked',
                'done': 'Done',
                'cancelled': 'Cancelled'
            };

            let html = '';
            statuses.forEach(function(status) {
                const count = SC.commentsData.statusCounts[status] || 0;
                const isActive = SC.commentsData.currentStatus === status;
                html += '<button type="button" class="sc-status-tab' + (isActive ? ' active' : '') + '" data-status="' + status + '">';
                html += statusLabels[status] || status;
                html += '<span class="sc-status-count">' + count + '</span>';
                html += '</button>';
            });

            $('#sc-status-tabs').html(html);

            // Bind click events
            $('.sc-status-tab').on('click', function() {
                SC.commentsData.currentStatus = $(this).data('status');
                $('.sc-status-tab').removeClass('active');
                $(this).addClass('active');
                SC.loadComments();
            });
        },

        /**
         * Render slug filter dropdown
         */
        renderSlugFilter: function() {
            const $select = $('#sc-slug-filter');
            const currentVal = $select.val();

            $select.find('option:not(:first)').remove();

            this.commentsData.slugs.forEach(function(slug) {
                $select.append('<option value="' + slug + '">' + slug + '</option>');
            });

            if (currentVal && this.commentsData.slugs.includes(currentVal)) {
                $select.val(currentVal);
            }
        },

        /**
         * Render comments list
         */
        renderComments: function() {
            const comments = this.getFilteredComments();

            if (comments.length === 0) {
                $('#sc-comments-list').html('<div class="sc-comments-empty"><p>No comments found.</p></div>');
                return;
            }

            let html = '';
            comments.forEach(function(comment) {
                html += SC.renderCommentCard(comment);
            });

            $('#sc-comments-list').html(html);

            // Bind events
            this.bindCommentEvents();
        },

        /**
         * Get comments filtered by frontend filters (priority, slug)
         */
        getFilteredComments: function() {
            let comments = this.commentsData.comments;

            // Filter by priority
            if (this.commentsData.currentPriority) {
                comments = comments.filter(function(c) {
                    return c.priority === SC.commentsData.currentPriority;
                });
            }

            // Filter by slug
            if (this.commentsData.currentSlug) {
                comments = comments.filter(function(c) {
                    return c.slug === SC.commentsData.currentSlug;
                });
            }

            return comments;
        },

        /**
         * Render a single comment card
         */
        renderCommentCard: function(comment) {
            const statusLabels = {
                'todo': 'To Do',
                'in_progress': 'In Progress',
                'review': 'Review',
                'rework': 'Rework',
                'on_hold': 'On Hold',
                'blocked': 'Blocked',
                'done': 'Done',
                'cancelled': 'Cancelled'
            };

            const date = new Date(comment.date);
            const dateStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
            const priority = comment.priority || 'normal';

            let html = '<div class="sc-comment-card" data-id="' + comment.id + '">';

            // Header - comment number and priority badge left-justified
            const priorityLabels = {
                'low': 'Low',
                'normal': 'Normal',
                'high': 'High'
            };

            html += '<div class="sc-comment-header">';
            html += '<span class="sc-comment-number">#' + comment.commentNumber + '</span>';
            html += '<select class="sc-priority-select" data-comment-id="' + comment.id + '">';
            Object.keys(priorityLabels).forEach(function(p) {
                const selected = priority === p ? ' selected' : '';
                html += '<option value="' + p + '"' + selected + '>' + priorityLabels[p] + '</option>';
            });
            html += '</select>';
            if (comment.slug) {
                html += '<span class="sc-comment-slug">' + comment.slug + '</span>';
            }
            html += '</div>';

            // Content
            html += '<div class="sc-comment-content">';
            if (comment.title) {
                html += '<h4 class="sc-comment-title">' + this.escapeHtml(comment.title) + '</h4>';
            }
            html += '<p class="sc-comment-text">' + this.renderMarkdownLite(comment.text || '') + '</p>';

            // Dev brief (AI-written, owner/team only; the API omits it otherwise).
            // Same shape as the widget and dashboard: a "Dev brief" toggle, then
            // a panel with the "written by AI" eyebrow, title, summary, fix, facts.
            if (comment.brief && comment.brief.status === 'ready' && comment.brief.title) {
                const b = comment.brief;
                const facts = [];
                if (comment.element && comment.element.fingerprint) {
                    const fp = comment.element.fingerprint;
                    const cls = (fp.stableClassName || fp.className || '').trim().split(/\s+/)[0];
                    if (fp.id) facts.push('#' + fp.id);
                    else if (fp.tagName) facts.push(cls ? fp.tagName + '.' + cls : fp.tagName);
                }
                if (comment.metadata && comment.metadata.viewport) facts.push(comment.metadata.viewport);
                if (comment.metadata && comment.metadata.browser) facts.push(comment.metadata.browser);
                if (comment.slug) facts.push(comment.slug);

                html += '<div class="sc-comment-brief">';
                html += '<button type="button" class="sc-toggle-brief" aria-expanded="false">Dev brief <span class="sc-toggle-brief-chevron">&#8964;</span></button>';
                html += '<div class="sc-brief-panel" style="display:none;">';
                html += '<div class="sc-brief-eyebrow">&#10022; Written by AI</div>';
                html += '<strong class="sc-brief-title">' + this.escapeHtml(b.title) + '</strong>';
                html += '<p class="sc-brief-summary">' + this.escapeHtml(b.summary || '') + '</p>';
                if (b.suggestedFix) {
                    html += '<p class="sc-brief-fix"><span class="sc-brief-fix-label">Likely fix:</span> ' + this.escapeHtml(b.suggestedFix) + '</p>';
                }
                if (facts.length) {
                    html += '<div class="sc-brief-facts">' + facts.map(function(f) {
                        return '<span>' + SC.escapeHtml(f) + '</span>';
                    }).join('') + '</div>';
                }
                html += '</div>';
                html += '</div>';
            }

            // Screenshot inside content
            if (comment.screenshot && comment.screenshot.url) {
                html += '<div class="sc-comment-screenshot">';
                html += '<a href="' + comment.screenshot.url + '" target="_blank">';
                html += '<img src="' + (comment.screenshot.thumbnailUrl || comment.screenshot.url) + '" alt="Screenshot">';
                html += '</a>';
                html += '</div>';
            }

            // Attachments inside content
            if (comment.attachments && comment.attachments.length > 0) {
                html += '<div class="sc-comment-attachments">';
                comment.attachments.forEach(function(att) {
                    html += '<a href="' + att.url + '" target="_blank" class="sc-attachment">';
                    html += '<span class="sc-attachment-icon">📎</span>';
                    html += '<span class="sc-attachment-name">' + SC.escapeHtml(att.name) + '</span>';
                    html += '</a>';
                });
                html += '</div>';
            }

            // Replies section - inside content
            html += '<div class="sc-comment-replies" data-comment-id="' + comment.id + '">';
            html += '<button type="button" class="sc-toggle-replies">';
            html += 'Replies (' + (comment.replies?.length || 0) + ')';
            html += '</button>';
            html += '<div class="sc-replies-list" style="display:none;">';

            if (comment.replies && comment.replies.length > 0) {
                comment.replies.forEach(function(reply) {
                    html += SC.renderReply(reply);
                });
            }

            // Reply form
            html += '<div class="sc-reply-form">';
            html += '<textarea class="sc-reply-text" placeholder="Write a reply..."></textarea>';
            html += '<div class="sc-reply-actions">';
            html += '<label class="sc-file-upload">';
            html += '<input type="file" class="sc-reply-file" accept="image/*,.pdf,.doc,.docx">';
            html += '<span class="sc-attach-label">📎 Attach file</span>';
            html += '</label>';
            html += '<div class="sc-file-indicator" style="display:none;">';
            html += '<span class="sc-file-indicator-icon">📄</span>';
            html += '<span class="sc-file-indicator-name"></span>';
            html += '<button type="button" class="sc-file-remove" title="Remove file">&times;</button>';
            html += '</div>';
            html += '<button type="button" class="sc-submit-reply">Reply</button>';
            html += '</div>';
            html += '</div>';

            html += '</div>'; // .sc-replies-list
            html += '</div>'; // .sc-comment-replies

            html += '</div>'; // .sc-comment-content

            // Footer - meta and actions combined
            html += '<div class="sc-comment-footer">';
            html += '<div class="sc-comment-meta">';
            html += '<span class="sc-comment-author">' + this.escapeHtml(comment.author?.name || 'Anonymous') + '</span>';
            html += '<span class="sc-comment-date">' + dateStr + '</span>';
            if (comment.metadata?.browser) {
                html += '<span class="sc-comment-browser">' + comment.metadata.browser + '</span>';
            }
            html += '</div>';
            html += '<div class="sc-comment-actions">';
            if (comment.slug) {
                const baseUrl = (simcoAdmin.siteUrl || '').replace(/\/$/, '');
                const viewUrl = baseUrl + comment.slug + '#simple-comment=' + comment.id;
                html += '<a href="' + viewUrl + '" target="_blank" class="sc-view-btn" title="View on page">View</a>';
            }
            html += '<select class="sc-status-select" data-comment-id="' + comment.id + '">';
            // Use enabledStatuses from commentsData, fallback to defaults
            const enabledStatuses = SC.commentsData.enabledStatuses.length > 0
                ? SC.commentsData.enabledStatuses
                : ['todo', 'review', 'done'];
            enabledStatuses.forEach(function(status) {
                const selected = comment.status === status ? ' selected' : '';
                html += '<option value="' + status + '"' + selected + '>' + statusLabels[status] + '</option>';
            });
            html += '</select>';
            html += '</div>';
            html += '</div>';

            html += '</div>'; // .sc-comment-card

            return html;
        },

        /**
         * Render a reply
         */
        renderReply: function(reply) {
            const date = new Date(reply.date);
            const dateStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});

            let html = '<div class="sc-reply">';
            html += '<div class="sc-reply-header">';
            html += '<span class="sc-reply-author">' + this.escapeHtml(reply.author?.name || 'Unknown') + '</span>';
            html += '<span class="sc-reply-date">' + dateStr + '</span>';
            html += '</div>';
            html += '<p class="sc-reply-text">' + this.renderMarkdownLite(reply.text || '') + '</p>';

            if (reply.attachments && reply.attachments.length > 0) {
                html += '<div class="sc-reply-attachments">';
                reply.attachments.forEach(function(att) {
                    html += '<a href="' + att.url + '" target="_blank" class="sc-attachment">';
                    html += '<span class="sc-attachment-name">' + SC.escapeHtml(att.name) + '</span>';
                    html += '</a>';
                });
                html += '</div>';
            }

            html += '</div>';
            return html;
        },

        /**
         * Bind comment-related events
         */
        bindCommentEvents: function() {
            // Status change
            $('.sc-status-select').off('change').on('change', function() {
                const commentId = $(this).data('comment-id');
                const status = $(this).val();
                SC.updateComment(commentId, status, null);
            });

            // Priority change
            $('.sc-priority-select').off('change').on('change', function() {
                const commentId = $(this).data('comment-id');
                const priority = $(this).val();
                SC.updateComment(commentId, null, priority);
            });

            // Toggle replies
            $('.sc-toggle-replies').off('click').on('click', function() {
                $(this).siblings('.sc-replies-list').slideToggle(200);
            });

            // Toggle dev brief
            $('.sc-toggle-brief').off('click').on('click', function() {
                const $btn = $(this);
                const open = $btn.attr('aria-expanded') === 'true';
                $btn.attr('aria-expanded', open ? 'false' : 'true');
                $btn.siblings('.sc-brief-panel').slideToggle(200);
            });

            // Submit reply
            $('.sc-submit-reply').off('click').on('click', function() {
                const $card = $(this).closest('.sc-comment-card');
                const commentId = $card.data('id');
                // Use textarea selector to avoid matching <p class="sc-reply-text"> from rendered replies
                const $textarea = $card.find('.sc-reply-form textarea.sc-reply-text');
                const $fileInput = $card.find('.sc-reply-form .sc-reply-file');
                const text = $textarea.val();

                if (!text.trim()) {
                    alert('Please enter a reply');
                    return;
                }

                SC.submitReply(commentId, text, $fileInput[0].files[0], $card);
            });

            // File selection feedback
            $('.sc-reply-file').off('change').on('change', function() {
                const $actions = $(this).closest('.sc-reply-actions');
                const $indicator = $actions.find('.sc-file-indicator');
                const $label = $actions.find('.sc-file-upload');
                if (this.files && this.files.length > 0) {
                    const fileName = this.files[0].name;
                    // Truncate long filenames
                    const displayName = fileName.length > 25 ? fileName.substring(0, 22) + '...' : fileName;
                    $indicator.find('.sc-file-indicator-name').text(displayName);
                    $indicator.show();
                    $label.hide();
                } else {
                    $indicator.hide();
                    $label.show();
                }
            });

            // Remove file button
            $('.sc-file-remove').off('click').on('click', function(e) {
                e.preventDefault();
                const $actions = $(this).closest('.sc-reply-actions');
                const $fileInput = $actions.find('.sc-reply-file');
                const $indicator = $actions.find('.sc-file-indicator');
                const $label = $actions.find('.sc-file-upload');

                // Clear the file input
                $fileInput.val('');
                $indicator.hide();
                $label.show();
            });
        },

        /**
         * Update comment status or priority
         */
        updateComment: function(commentId, status, priority) {
            const data = {
                action: 'simco_update_comment',
                nonce: simcoAdmin.nonce,
                commentId: commentId
            };

            if (status) data.status = status;
            if (priority) data.priority = priority;

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: data,
                success: function(response) {
                    if (response.success) {
                        // Reload comments to reflect changes
                        if (status) {
                            SC.loadComments();
                        }
                    } else {
                        alert(response.data?.message || 'Failed to update comment');
                    }
                },
                error: function() {
                    alert('Failed to update comment');
                }
            });
        },

        /**
         * Submit a reply
         */
        submitReply: function(commentId, text, file, $card) {
            const $button = $card.find('.sc-submit-reply');
            const originalText = $button.text();
            $button.prop('disabled', true).text('Sending...');

            const formData = new FormData();
            formData.append('action', 'simco_add_reply');
            formData.append('nonce', simcoAdmin.nonce);
            formData.append('commentId', commentId);
            formData.append('text', text);

            if (file) {
                formData.append('file', file);
            }

            $.ajax({
                url: simcoAdmin.ajaxUrl,
                method: 'POST',
                data: formData,
                processData: false,
                contentType: false,
                success: function(response) {
                    if (response.success) {
                        // Add reply to UI
                        const $repliesList = $card.find('.sc-replies-list');
                        const replyHtml = SC.renderReply(response.data.reply);
                        $repliesList.find('.sc-reply-form').before(replyHtml);

                        // Clear form
                        $card.find('textarea.sc-reply-text').val('');
                        $card.find('.sc-reply-file').val('');
                        $card.find('.sc-file-indicator').hide();
                        $card.find('.sc-file-upload').show();

                        // Update reply count
                        const $toggle = $card.find('.sc-toggle-replies');
                        const currentCount = parseInt($toggle.text().match(/\d+/)[0]) || 0;
                        $toggle.text('Replies (' + (currentCount + 1) + ')');

                        // Make sure replies are visible
                        $repliesList.show();
                    } else {
                        const code = response.data && response.data.code ? ' [' + response.data.code + ']' : '';
                        const msg = response.data && response.data.message ? response.data.message : 'Failed to add reply';
                        alert('Reply failed' + code + ': ' + msg);
                    }
                    $button.prop('disabled', false).text(originalText);
                },
                error: function(xhr, status, err) {
                    const bodyText = xhr && xhr.responseText ? xhr.responseText : '';
                    let parsed;
                    try { parsed = JSON.parse(bodyText); } catch (e) { parsed = null; }
                    const code = parsed && parsed.data && parsed.data.code ? parsed.data.code : (xhr && xhr.status ? 'http_' + xhr.status : 'network');
                    const msg = parsed && parsed.data && parsed.data.message ? parsed.data.message : (bodyText || err || 'Network error');
                    alert('Reply failed [' + code + ']: ' + msg);
                    if (window.console && console.error) {
                        console.error('[SimCo] reply failed', { status: xhr && xhr.status, code: code, message: msg, body: bodyText });
                    }
                    $button.prop('disabled', false).text(originalText);
                }
            });
        },

        /**
         * Handle priority filter change
         */
        handlePriorityFilter: function() {
            this.commentsData.currentPriority = $('#sc-priority-filter').val();
            this.renderComments();
        },

        /**
         * Handle slug filter change
         */
        handleSlugFilter: function() {
            this.commentsData.currentSlug = $('#sc-slug-filter').val();
            this.renderComments();
        },

        /**
         * Load more comments
         */
        loadMoreComments: function() {
            this.commentsData.offset += this.commentsData.limit;
            this.loadComments(true);
        },

        /**
         * Update pagination UI
         */
        updatePagination: function() {
            const showing = this.commentsData.comments.length;
            const total = this.commentsData.filtered;

            if (showing < total) {
                $('#sc-comments-pagination').show();
                $('#sc-comments-count').text('Showing ' + showing + ' of ' + total);
            } else {
                $('#sc-comments-pagination').hide();
            }
        },

        /**
         * Markdown Lite: escape HTML, then `code` -> <code>, **bold** -> <strong>,
         * lines starting with "- " -> <ul><li>, other line breaks -> <br>
         */
        renderMarkdownLite: function(text) {
            const inline = function(segment) {
                const parts = segment.split(/`([^`\n]+)`/g);
                let out = '';
                for (let i = 0; i < parts.length; i++) {
                    if (i % 2 === 1) {
                        out += '<code>' + parts[i] + '</code>';
                    } else {
                        out += parts[i].replace(/\*\*([^*\n](?:[^*\n]|\*(?!\*))*?)\*\*/g, '<strong>$1</strong>');
                    }
                }
                return out;
            };
            const lines = this.escapeHtml(text || '').split('\n');
            let html = '';
            let list = null;
            let prevWasLine = false;
            for (let i = 0; i < lines.length; i++) {
                const m = lines[i].match(/^- (.*)$/);
                if (m) {
                    if (list === null) list = [];
                    list.push('<li>' + inline(m[1]) + '</li>');
                    prevWasLine = false;
                    continue;
                }
                if (list !== null) {
                    html += '<ul>' + list.join('') + '</ul>';
                    list = null;
                } else if (prevWasLine) {
                    html += '<br>';
                }
                html += inline(lines[i]);
                prevWasLine = true;
            }
            if (list !== null) html += '<ul>' + list.join('') + '</ul>';
            return html;
        },

        /**
         * Escape HTML special characters
         */
        escapeHtml: function(text) {
            if (!text) return '';
            const map = {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#039;'
            };
            return text.replace(/[&<>"']/g, function(m) { return map[m]; });
        }
    };

    // Initialize on document ready
    $(document).ready(function() {
        SC.init();
    });

})(jQuery);
