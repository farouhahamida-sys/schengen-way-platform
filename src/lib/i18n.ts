import type { Language } from './types';

type TranslationKey =
  | 'appName'
  | 'tagline'
  | 'nav.home'
  | 'nav.dashboard'
  | 'nav.settings'
  | 'nav.alerts'
  | 'nav.admin'
  | 'nav.login'
  | 'nav.register'
  | 'nav.logout'
  | 'nav.myAccount'
  | 'hero.title'
  | 'hero.subtitle'
  | 'hero.cta'
  | 'hero.secondaryCta'
  | 'hero.stat1'
  | 'hero.stat2'
  | 'hero.stat3'
  | 'process.title'
  | 'process.subtitle'
  | 'process.step1'
  | 'process.step1Desc'
  | 'process.step2'
  | 'process.step2Desc'
  | 'process.step3'
  | 'process.step3Desc'
  | 'process.step4'
  | 'process.step4Desc'
  | 'visaTypes.title'
  | 'visaTypes.subtitle'
  | 'contact.title'
  | 'contact.subtitle'
  | 'contact.phone'
  | 'contact.whatsapp'
  | 'contact.email'
  | 'dashboard.title'
  | 'dashboard.subtitle'
  | 'dashboard.country'
  | 'dashboard.city'
  | 'dashboard.category'
  | 'dashboard.status'
  | 'dashboard.lastChecked'
  | 'dashboard.nextCheck'
  | 'dashboard.history'
  | 'dashboard.screenshot'
  | 'dashboard.noData'
  | 'dashboard.allCountries'
  | 'dashboard.allCities'
  | 'dashboard.allCategories'
  | 'dashboard.filterByCountry'
  | 'dashboard.filterByCity'
  | 'dashboard.filterByCategory'
  | 'status.available'
  | 'status.notAvailable'
  | 'status.checking'
  | 'status.blockedCaptcha'
  | 'status.blockedMfa'
  | 'status.loginRequired'
  | 'status.blockedAccess'
  | 'status.loginFailed'
  | 'status.errorStatus'
  | 'status.verificationSuccessful'
  | 'status.accessUnavailable'
  | 'settings.title'
  | 'settings.subtitle'
  | 'settings.profile'
  | 'settings.fullName'
  | 'settings.phone'
  | 'settings.telegramId'
  | 'settings.language'
  | 'settings.subscriptions'
  | 'settings.addSubscription'
  | 'settings.selectCountry'
  | 'settings.selectCity'
  | 'settings.selectCategory'
  | 'settings.alertActive'
  | 'settings.channels'
  | 'settings.channelTelegram'
  | 'settings.channelSms'
  | 'settings.channelEmail'
  | 'settings.channelPush'
  | 'settings.save'
  | 'settings.saved'
  | 'settings.noSubscriptions'
  | 'settings.delete'
  | 'alerts.title'
  | 'alerts.subtitle'
  | 'alerts.empty'
  | 'alerts.date'
  | 'alerts.status'
  | 'alerts.channels'
  | 'admin.title'
  | 'admin.subtitle'
  | 'admin.users'
  | 'admin.countries'
  | 'admin.categories'
  | 'admin.statuses'
  | 'admin.notifications'
  | 'admin.statistics'
  | 'admin.activity'
  | 'admin.totalUsers'
  | 'admin.totalSubscriptions'
  | 'admin.totalAlerts'
  | 'admin.activeStatuses'
  | 'admin.manageStatuses'
  | 'admin.updateStatus'
  | 'admin.addCountry'
  | 'admin.addCity'
  | 'admin.addCategory'
  | 'admin.countryName'
  | 'admin.countryCode'
  | 'admin.cityName'
  | 'admin.categoryNameAr'
  | 'admin.categoryNameFr'
  | 'admin.activate'
  | 'admin.deactivate'
  | 'admin.save'
  | 'auth.login'
  | 'auth.register'
  | 'auth.email'
  | 'auth.password'
  | 'auth.fullName'
  | 'auth.loginButton'
  | 'auth.registerButton'
  | 'auth.noAccount'
  | 'auth.haveAccount'
  | 'auth.loginHere'
  | 'auth.registerHere'
  | 'auth.error'
  | 'auth.loginSuccess'
  | 'auth.registerSuccess'
  | 'footer.rights'
  | 'footer.disclaimer'
  | 'common.loading'
  | 'common.error'
  | 'common.save'
  | 'common.cancel'
  | 'common.delete'
  | 'common.add'
  | 'common.edit'
  | 'common.back'
  | 'common.search'
  | 'common.confirm'
  | 'common.close'
  | 'common.yes'
  | 'common.no'
  | 'nav.monitoring'
  | 'nav.clientAccounts'
  | 'monitoring.title'
  | 'monitoring.subtitle'
  | 'monitoring.clientAccounts'
  | 'monitoring.jobs'
  | 'monitoring.approvals'
  | 'monitoring.addAccount'
  | 'monitoring.accountLabel'
  | 'monitoring.tlscontactEmail'
  | 'monitoring.tlscontactPassword'
  | 'monitoring.accountNotes'
  | 'monitoring.noAccounts'
  | 'monitoring.noJobs'
  | 'monitoring.noApprovals'
  | 'monitoring.startMonitoring'
  | 'monitoring.stopMonitoring'
  | 'monitoring.runCheck'
  | 'monitoring.checkInterval'
  | 'monitoring.lastRun'
  | 'monitoring.nextRun'
  | 'monitoring.appointmentFound'
  | 'monitoring.noAppointment'
  | 'monitoring.blockedCaptcha'
  | 'monitoring.blockedMfa'
  | 'monitoring.loginFailed'
  | 'monitoring.statusIdle'
  | 'monitoring.statusRunning'
  | 'monitoring.statusPaused'
  | 'monitoring.statusError'
  | 'monitoring.statusStopped'
  | 'monitoring.approveBooking'
  | 'monitoring.rejectBooking'
  | 'monitoring.approvalPending'
  | 'monitoring.approvalApproved'
  | 'monitoring.approvalRejected'
  | 'monitoring.approvalExpired'
  | 'monitoring.approvalBooked'
  | 'monitoring.appointmentDetails'
  | 'monitoring.runHistory'
  | 'monitoring.noRuns'
  | 'monitoring.manualBookingRequired'
  | 'monitoring.credentialsEncrypted'
  | 'monitoring.securityNotice'
  | 'monitoring.duration'
  | 'monitoring.seconds'
  | 'monitoring.start'
  | 'monitoring.stop'
  | 'monitoring.approve'
  | 'monitoring.reject'
  | 'calendar.today'
  | 'calendar.months.january'
  | 'calendar.months.february'
  | 'calendar.months.march'
  | 'calendar.months.april'
  | 'calendar.months.may'
  | 'calendar.months.june'
  | 'calendar.months.july'
  | 'calendar.months.august'
  | 'calendar.months.september'
  | 'calendar.months.october'
  | 'calendar.months.november'
  | 'calendar.months.december'
  | 'calendar.days.mon'
  | 'calendar.days.tue'
  | 'calendar.days.wed'
  | 'calendar.days.thu'
  | 'calendar.days.fri'
  | 'calendar.days.sat'
  | 'calendar.days.sun'
  | 'calendar.prevMonth'
  | 'calendar.nextMonth'
  | 'calendar.appointmentsOn'
  | 'calendar.noAppointments'
  | 'calendar.date'
  | 'calendar.time'
  | 'calendar.center'
  | 'calendar.category'
  | 'calendar.status'
  | 'calendar.notes'
  | 'status.pending'
  | 'status.unavailable'
  | 'admin.appointments'
  | 'admin.addAppointment'
  | 'admin.editAppointment'
  | 'admin.appointmentDate'
  | 'admin.appointmentTime'
  | 'admin.appointmentCenter'
  | 'admin.appointmentStatus'
  | 'admin.appointmentNotes'
  | 'admin.noAppointments'
  | 'admin.deleteAppointment'
  | 'admin.confirmDeleteAppointment'
  | 'settings.telegram'
  | 'settings.telegramEnabled'
  | 'settings.telegramChatId'
  | 'settings.telegramDescription'
  | 'settings.telegramBotInfo'
  | 'admin.telegram'
  | 'telegram.title'
  | 'telegram.subtitle'
  | 'telegram.botToken'
  | 'telegram.botTokenHelp'
  | 'telegram.chatId'
  | 'telegram.chatIdHelp'
  | 'telegram.chatIdFromProfile'
  | 'telegram.enableNotifications'
  | 'telegram.saveSettings'
  | 'telegram.sendTest'
  | 'telegram.testSuccess'
  | 'telegram.testFailed'
  | 'telegram.connected'
  | 'telegram.disconnected'
  | 'telegram.botActive'
  | 'telegram.noToken'
  | 'telegram.invalidToken'
  | 'telegram.checkConfig'
  | 'telegram.refresh'
  | 'telegram.noSettings'
  | 'telegram.securityTitle'
  | 'telegram.securityPoint1'
  | 'telegram.securityPoint2'
  | 'telegram.securityPoint3'
  | 'telegram.securityPoint4'
  | 'telegram.chatIds'
  | 'telegram.chatIdsHelp'
  | 'telegram.testConnection'
  | 'telegram.testAlert'
  | 'telegram.testAlertSuccess'
  | 'telegram.testAlertFailed'
  | 'telegram.saving'
  | 'telegram.testing'
  | 'telegram.checking'
  | 'telegram.noChatIds'
  | 'telegram.invalidChatIds'
  | 'telegram.connectionSuccess'
  | 'telegram.connectionFailed'
  | 'telegram.savedSuccess'
  | 'telegram.alertSentTo'
  | 'telegram.recipients'
  | 'bot.title'
  | 'bot.subtitle'
  | 'bot.start'
  | 'bot.stop'
  | 'bot.running'
  | 'bot.stopped'
  | 'bot.error'
  | 'bot.status'
  | 'bot.lastCheck'
  | 'bot.nextCheck'
  | 'bot.totalChecks'
  | 'bot.totalAppointments'
  | 'bot.monitoredCategories'
  | 'bot.checkInterval'
  | 'bot.starting'
  | 'bot.stopping'
  | 'bot.startSuccess'
  | 'bot.stopSuccess'
  | 'bot.startError'
  | 'bot.stopError'
  | 'bot.runCheckNow'
  | 'bot.checkRunning'
  | 'bot.noJobsConfigured'
  | 'bot.lastError'
  | 'bot.continuesRunning'
  | 'bot.realAlertsOnly'
  | 'bot.testConnection'
  | 'bot.credsNotConfigured'
  | 'bot.credsConfigured';

type Translations = Record<Language, Record<TranslationKey, string>>;

const fr: Record<TranslationKey, string> = {
  appName: 'Tunisia Visa Alert',
  tagline: 'Surveillance de rendez-vous visa en temps réel',
  'nav.home': 'Accueil',
  'nav.dashboard': 'Tableau de bord',
  'nav.settings': 'Paramètres',
  'nav.alerts': 'Mes alertes',
  'nav.admin': 'Administration',
  'nav.login': 'Connexion',
  'nav.register': "S'inscrire",
  'nav.logout': 'Déconnexion',
  'nav.myAccount': 'Mon compte',
  'hero.title': 'Surveillez vos rendez-vous visa en temps réel',
  'hero.subtitle': 'Recevez des alertes instantanées dès qu\'un rendez-vous pour votre visa devient disponible en Tunisie. France, Allemagne — toutes les catégories de visa, un seul tableau de bord.',
  'hero.cta': 'Voir le tableau de bord',
  'hero.secondaryCta': 'Créer un compte',
  'hero.stat1': 'Pays surveillés',
  'hero.stat2': 'Catégories de visa',
  'hero.stat3': 'Canaux d\'alerte',
  'process.title': 'Comment ça marche',
  'process.subtitle': 'Un processus simple en 4 étapes pour ne plus jamais manquer un rendez-vous',
  'process.step1': 'Créez votre compte',
  'process.step1Desc': 'Inscrivez-vous gratuitement et sélectionnez le pays, la ville et le type de visa que vous souhaitez surveiller.',
  'process.step2': 'Choisissez vos alertes',
  'process.step2Desc': 'Activez les canaux de notification de votre choix : Telegram, SMS, email ou notifications push.',
  'process.step3': 'Surveillance automatique',
  'process.step3Desc': 'Notre système surveille en continu la disponibilité des rendez-vous via des intégrations autorisées.',
  'process.step4': 'Recevez vos alertes',
  'process.step4Desc': 'Dès qu\'un rendez-vous est disponible, vous recevez une notification instantanée sur tous vos canaux.',
  'visaTypes.title': 'Types de visa surveillés',
  'visaTypes.subtitle': 'Nous surveillons les rendez-vous pour toutes les catégories de visa suivantes',
  'contact.title': 'Contactez-nous',
  'contact.subtitle': 'Une question ? Notre équipe est là pour vous aider',
  'contact.phone': 'Téléphone',
  'contact.whatsapp': 'WhatsApp',
  'contact.email': 'Email',
  'dashboard.title': 'Tableau de bord des rendez-vous',
  'dashboard.subtitle': 'Disponibilité des rendez-vous par pays, ville et catégorie de visa',
  'dashboard.country': 'Pays',
  'dashboard.city': 'Ville',
  'dashboard.category': 'Catégorie',
  'dashboard.status': 'Statut',
  'dashboard.lastChecked': 'Dernière vérification',
  'dashboard.nextCheck': 'Prochaine vérification',
  'dashboard.history': 'Historique',
  'dashboard.screenshot': 'Capture d\'écran',
  'dashboard.noData': 'Aucune donnée disponible',
  'dashboard.allCountries': 'Tous les pays',
  'dashboard.allCities': 'Toutes les villes',
  'dashboard.allCategories': 'Toutes les catégories',
  'dashboard.filterByCountry': 'Filtrer par pays',
  'dashboard.filterByCity': 'Filtrer par ville',
  'dashboard.filterByCategory': 'Filtrer par catégorie',
  'status.available': 'Disponible',
  'status.notAvailable': 'Non disponible',
  'status.verificationSuccessful': 'Vérification réussie — aucun rendez-vous',
  'status.accessUnavailable': 'Accès indisponible',
  'status.checking': 'Vérification en cours',
  'status.blockedCaptcha': 'Bloqué par CAPTCHA',
  'status.blockedMfa': 'Bloqué par MFA',
  'status.loginRequired': 'Connexion requise',
  'status.blockedAccess': 'Accès bloqué (Cloudflare)',
  'status.loginFailed': 'Échec de connexion',
  'status.errorStatus': 'Erreur',
  'settings.title': 'Mes paramètres',
  'settings.subtitle': 'Gérez votre profil et vos préférences d\'alerte',
  'settings.profile': 'Profil',
  'settings.fullName': 'Nom complet',
  'settings.phone': 'Téléphone',
  'settings.telegramId': 'ID Telegram',
  'settings.language': 'Langue préférée',
  'settings.subscriptions': 'Mes abonnements d\'alerte',
  'settings.addSubscription': 'Ajouter un abonnement',
  'settings.selectCountry': 'Sélectionner un pays',
  'settings.selectCity': 'Sélectionner une ville',
  'settings.selectCategory': 'Sélectionner une catégorie',
  'settings.alertActive': 'Alertes activées',
  'settings.channels': 'Canaux de notification',
  'settings.channelTelegram': 'Telegram',
  'settings.channelSms': 'SMS',
  'settings.channelEmail': 'Email',
  'settings.channelPush': 'Notifications push',
  'settings.save': 'Enregistrer',
  'settings.saved': 'Modifications enregistrées',
  'settings.noSubscriptions': 'Aucun abonnement. Ajoutez-en un pour commencer à recevoir des alertes.',
  'settings.delete': 'Supprimer',
  'alerts.title': 'Historique des alertes',
  'alerts.subtitle': 'Toutes les alertes que vous avez reçues',
  'alerts.empty': 'Aucune alerte reçue pour le moment. Vous recevrez des notifications ici dès qu\'un rendez-vous sera disponible.',
  'alerts.date': 'Date',
  'alerts.status': 'Statut',
  'alerts.channels': 'Canaux',
  'admin.title': 'Tableau de bord administrateur',
  'admin.subtitle': 'Gérez les utilisateurs, les pays, les catégories et les statuts',
  'admin.users': 'Utilisateurs',
  'admin.countries': 'Pays et villes',
  'admin.categories': 'Catégories de visa',
  'admin.statuses': 'Statuts de rendez-vous',
  'admin.notifications': 'Paramètres de notification',
  'admin.statistics': 'Statistiques',
  'admin.activity': 'Activité récente',
  'admin.totalUsers': 'Utilisateurs totaux',
  'admin.totalSubscriptions': 'Abonnements actifs',
  'admin.totalAlerts': 'Alertes envoyées',
  'admin.activeStatuses': 'Statuts actifs',
  'admin.manageStatuses': 'Gérer les statuts',
  'admin.updateStatus': 'Mettre à jour le statut',
  'admin.addCountry': 'Ajouter un pays',
  'admin.addCity': 'Ajouter une ville',
  'admin.addCategory': 'Ajouter une catégorie',
  'admin.countryName': 'Nom du pays',
  'admin.countryCode': 'Code pays',
  'admin.cityName': 'Nom de la ville',
  'admin.categoryNameAr': 'Nom en arabe',
  'admin.categoryNameFr': 'Nom en français',
  'admin.activate': 'Activer',
  'admin.deactivate': 'Désactiver',
  'admin.save': 'Enregistrer',
  'auth.login': 'Connexion',
  'auth.register': 'Inscription',
  'auth.email': 'Adresse email',
  'auth.password': 'Mot de passe',
  'auth.fullName': 'Nom complet',
  'auth.loginButton': 'Se connecter',
  'auth.registerButton': "S'inscrire",
  'auth.noAccount': "Pas encore de compte ?",
  'auth.haveAccount': 'Déjà inscrit ?',
  'auth.loginHere': 'Connectez-vous',
  'auth.registerHere': 'Créez un compte',
  'auth.error': 'Une erreur est survenue',
  'auth.loginSuccess': 'Connexion réussie',
  'auth.registerSuccess': 'Compte créé avec succès',
  'footer.rights': 'Tous droits réservés',
  'footer.disclaimer': 'Plateforme de surveillance autorisée. Nous ne contournons pas les CAPTCHA ni les restrictions d\'accès.',
  'common.loading': 'Chargement...',
  'common.error': 'Erreur',
  'common.save': 'Enregistrer',
  'common.cancel': 'Annuler',
  'common.delete': 'Supprimer',
  'common.add': 'Ajouter',
  'common.edit': 'Modifier',
  'common.back': 'Retour',
  'common.search': 'Rechercher',
  'common.confirm': 'Confirmer',
  'common.close': 'Fermer',
  'common.yes': 'Oui',
  'common.no': 'Non',
  'nav.monitoring': 'Surveillance auto',
  'nav.clientAccounts': 'Comptes clients',
  'monitoring.title': 'Surveillance automatique',
  'monitoring.subtitle': 'Surveillance automatique des rendez-vous via Cloudflare Workers et Browser Run',
  'monitoring.clientAccounts': 'Comptes clients TLScontact',
  'monitoring.jobs': 'Tâches de surveillance',
  'monitoring.approvals': 'Approbations de réservation',
  'monitoring.addAccount': 'Ajouter un compte client',
  'monitoring.accountLabel': 'Nom du compte',
  'monitoring.tlscontactEmail': 'Email TLScontact',
  'monitoring.tlscontactPassword': 'Mot de passe TLScontact',
  'monitoring.accountNotes': 'Notes',
  'monitoring.noAccounts': 'Aucun compte client. Ajoutez-en un pour commencer la surveillance.',
  'monitoring.noJobs': 'Aucune tâche de surveillance. Démarrez la surveillance depuis un compte client.',
  'monitoring.noApprovals': 'Aucune approbation en attente.',
  'monitoring.startMonitoring': 'Démarrer la surveillance',
  'monitoring.stopMonitoring': 'Arrêter la surveillance',
  'monitoring.runCheck': 'Lancer une vérification',
  'monitoring.checkInterval': 'Intervalle de vérification (secondes)',
  'monitoring.lastRun': 'Dernière vérification',
  'monitoring.nextRun': 'Prochaine vérification',
  'monitoring.appointmentFound': 'Rendez-vous trouvé',
  'monitoring.noAppointment': 'Aucun rendez-vous disponible',
  'monitoring.blockedCaptcha': 'Bloqué par CAPTCHA — intervention manuelle requise',
  'monitoring.blockedMfa': 'Bloqué par MFA — intervention manuelle requise',
  'monitoring.loginFailed': 'Échec de connexion — vérifiez les identifiants',
  'monitoring.statusIdle': 'Inactif',
  'monitoring.statusRunning': 'En cours',
  'monitoring.statusPaused': 'En pause',
  'monitoring.statusError': 'Erreur',
  'monitoring.statusStopped': 'Arrêté',
  'monitoring.approveBooking': 'Approuver la réservation',
  'monitoring.rejectBooking': 'Rejeter',
  'monitoring.approvalPending': 'En attente',
  'monitoring.approvalApproved': 'Approuvé',
  'monitoring.approvalRejected': 'Rejeté',
  'monitoring.approvalExpired': 'Expiré',
  'monitoring.approvalBooked': 'Réservé',
  'monitoring.appointmentDetails': 'Détails du rendez-vous',
  'monitoring.runHistory': 'Historique des vérifications',
  'monitoring.noRuns': 'Aucune vérification effectuée.',
  'monitoring.manualBookingRequired': 'La réservation nécessite une intervention manuelle après approbation.',
  'monitoring.credentialsEncrypted': 'Identifiants chiffrés et stockés en toute sécurité',
  'monitoring.securityNotice': 'Les identifiants TLScontact sont chiffrés et ne sont jamais exposés dans le frontend ou les logs. La surveillance est en lecture seule et ne contourne pas les CAPTCHA, MFA ou restrictions d\'accès.',
  'monitoring.duration': 'Durée',
  'monitoring.seconds': 'secondes',
  'monitoring.start': 'Démarrer',
  'monitoring.stop': 'Arrêter',
  'monitoring.approve': 'Approuver',
  'monitoring.reject': 'Rejeter',
  'calendar.today': "Aujourd'hui",
  'calendar.months.january': 'Janvier',
  'calendar.months.february': 'Février',
  'calendar.months.march': 'Mars',
  'calendar.months.april': 'Avril',
  'calendar.months.may': 'Mai',
  'calendar.months.june': 'Juin',
  'calendar.months.july': 'Juillet',
  'calendar.months.august': 'Août',
  'calendar.months.september': 'Septembre',
  'calendar.months.october': 'Octobre',
  'calendar.months.november': 'Novembre',
  'calendar.months.december': 'Décembre',
  'calendar.days.mon': 'Lun',
  'calendar.days.tue': 'Mar',
  'calendar.days.wed': 'Mer',
  'calendar.days.thu': 'Jeu',
  'calendar.days.fri': 'Ven',
  'calendar.days.sat': 'Sam',
  'calendar.days.sun': 'Dim',
  'calendar.prevMonth': 'Mois précédent',
  'calendar.nextMonth': 'Mois suivant',
  'calendar.appointmentsOn': 'Rendez-vous le',
  'calendar.noAppointments': 'Aucun rendez-vous',
  'calendar.date': 'Date',
  'calendar.time': 'Heure',
  'calendar.center': 'Centre',
  'calendar.category': 'Catégorie',
  'calendar.status': 'Statut',
  'calendar.notes': 'Notes',
  'status.pending': 'En attente',
  'status.unavailable': 'Indisponible',
  'admin.appointments': 'Rendez-vous manuels',
  'admin.addAppointment': 'Ajouter un rendez-vous',
  'admin.editAppointment': 'Modifier le rendez-vous',
  'admin.appointmentDate': 'Date du rendez-vous',
  'admin.appointmentTime': 'Heure du rendez-vous',
  'admin.appointmentCenter': 'Centre TLScontact',
  'admin.appointmentStatus': 'Statut du rendez-vous',
  'admin.appointmentNotes': 'Notes (optionnel)',
  'admin.noAppointments': 'Aucun rendez-vous manuel. Ajoutez-en un pour l\'afficher sur le calendrier.',
  'admin.deleteAppointment': 'Supprimer',
  'admin.confirmDeleteAppointment': 'Voulez-vous vraiment supprimer ce rendez-vous ?',
  'settings.telegram': 'Notifications Telegram',
  'settings.telegramEnabled': 'Activer les notifications Telegram',
  'settings.telegramChatId': 'ID de chat Telegram',
  'settings.telegramDescription': 'Recevez des alertes instantanées sur Telegram dès qu\'un rendez-vous est disponible.',
  'settings.telegramBotInfo': 'Pour activer Telegram, démarrez une conversation avec notre bot et entrez votre ID de chat ci-dessous.',
  'admin.telegram': 'Notifications Telegram',
  'telegram.title': 'Notifications Telegram',
  'telegram.subtitle': 'Configurez votre bot Telegram pour recevoir des alertes automatiques',
  'telegram.botToken': 'Token du bot Telegram',
  'telegram.botTokenHelp': 'Créez un bot avec @BotFather sur Telegram et collez le token ici. Le token est stocké côté serveur uniquement.',
  'telegram.chatId': 'ID de chat Telegram',
  'telegram.chatIdHelp': 'Votre ID de chat est configuré dans votre profil (Paramètres > Profil).',
  'telegram.chatIdFromProfile': 'Configuré dans votre profil — voir Paramètres',
  'telegram.enableNotifications': 'Activer les notifications Telegram',
  'telegram.saveSettings': 'Enregistrer les paramètres',
  'telegram.sendTest': 'Envoyer un message test',
  'telegram.testSuccess': 'Message test envoyé avec succès! Vérifiez votre Telegram.',
  'telegram.testFailed': 'Échec de l\'envoi du message test. Vérifiez le token et votre ID de chat.',
  'telegram.connected': 'Connecté',
  'telegram.disconnected': 'Déconnecté',
  'telegram.botActive': 'Bot actif et opérationnel',
  'telegram.noToken': 'Aucun token de bot configuré. Ajoutez-le ci-dessous.',
  'telegram.invalidToken': 'Token invalide. Vérifiez le token auprès de @BotFather.',
  'telegram.checkConfig': 'Vérifiez la configuration du bot et votre ID de chat.',
  'telegram.refresh': 'Actualiser',
  'telegram.noSettings': 'Aucun paramètre de notification trouvé.',
  'telegram.securityTitle': 'Sécurité Telegram',
  'telegram.securityPoint1': 'Le token du bot est stocké côté serveur et n\'est jamais exposé dans le frontend.',
  'telegram.securityPoint2': 'Les alertes sont envoyées uniquement lorsqu\'un nouveau rendez-vous est détecté.',
  'telegram.securityPoint3': 'Les doublons sont automatiquement évités grâce à un journal d\'alertes.',
  'telegram.securityPoint4': 'Les paramètres Telegram sont protégés par authentification administrateur.',
  'telegram.chatIds': 'IDs de chat Telegram',
  'telegram.chatIdsHelp': 'Entrez un ou plusieurs IDs de chat séparés par des virgules. Ex: 123456789,987654321. Utilisez @userinfobot sur Telegram pour obtenir votre ID.',
  'telegram.testConnection': 'Tester la connexion',
  'telegram.testAlert': 'Envoyer une alerte test',
  'telegram.testAlertSuccess': 'Alerte test envoyée avec succès! Vérifiez votre Telegram.',
  'telegram.testAlertFailed': 'Échec de l\'envoi de l\'alerte test. Vérifiez le token et les IDs de chat.',
  'telegram.saving': 'Enregistrement...',
  'telegram.testing': 'Envoi...',
  'telegram.checking': 'Vérification...',
  'telegram.noChatIds': 'Aucun ID de chat configuré. Ajoutez-en au moins un ci-dessous.',
  'telegram.invalidChatIds': 'IDs de chat invalides. Utilisez des nombres séparés par des virgules.',
  'telegram.connectionSuccess': 'Connexion réussie au bot Telegram',
  'telegram.connectionFailed': 'Échec de connexion au bot Telegram',
  'telegram.savedSuccess': 'Paramètres Telegram enregistrés avec succès',
  'telegram.alertSentTo': 'Alerte envoyée à {count} destinataire(s)',
  'telegram.recipients': 'destinataires',
  'bot.title': 'Robot de surveillance',
  'bot.subtitle': 'Surveillance automatique des rendez-vous TLScontact',
  'bot.start': 'Démarrer le robot',
  'bot.stop': 'Arrêter le robot',
  'bot.running': 'En fonctionnement',
  'bot.stopped': 'Arrêté',
  'bot.error': 'Erreur',
  'bot.status': 'Statut du robot',
  'bot.lastCheck': 'Dernière vérification',
  'bot.nextCheck': 'Prochaine vérification',
  'bot.totalChecks': 'Total des vérifications',
  'bot.totalAppointments': 'Rendez-vous trouvés',
  'bot.monitoredCategories': 'Catégories surveillées',
  'bot.checkInterval': 'Intervalle de vérification',
  'bot.starting': 'Démarrage...',
  'bot.stopping': 'Arrêt...',
  'bot.startSuccess': 'Robot démarré avec succès',
  'bot.stopSuccess': 'Robot arrêté',
  'bot.startError': 'Erreur lors du démarrage du robot',
  'bot.stopError': 'Erreur lors de l\'arrêt du robot',
  'bot.runCheckNow': 'Vérifier maintenant',
  'bot.checkRunning': 'Vérification en cours...',
  'bot.noJobsConfigured': 'Aucune catégorie configurée pour la surveillance',
  'bot.lastError': 'Dernière erreur',
  'bot.continuesRunning': 'Le robot continue de fonctionner même lorsque vous fermez cette page',
  'bot.realAlertsOnly': 'Seuls les vrais rendez-vous déclenchent une alerte. Les messages test sont identifiés comme tests.',
  'bot.testConnection': 'Tester la connexion',
  'bot.credsNotConfigured': 'Identifiants TLScontact non configurés — le robot ne peut pas accéder au calendrier des rendez-vous.',
  'bot.credsConfigured': 'Identifiants TLScontact configurés',
};

const ar: Record<TranslationKey, string> = {
  appName: 'تنبيه تأشيرة تونس',
  tagline: 'مراقبة مواعد التأشيرة في الوقت الحقيقي',
  'nav.home': 'الرئيسية',
  'nav.dashboard': 'لوحة التحكم',
  'nav.settings': 'الإعدادات',
  'nav.alerts': 'تنبيهاتي',
  'nav.admin': 'الإدارة',
  'nav.login': 'تسجيل الدخول',
  'nav.register': 'إنشاء حساب',
  'nav.logout': 'تسجيل الخروج',
  'nav.myAccount': 'حسابي',
  'hero.title': 'راقب مواعيد تأشيرتك في الوقت الحقيقي',
  'hero.subtitle': 'احصل على تنبيهات فورية بمجرد توفر موعد لتأشيرتك في تونس. فرنسا، ألمانيا — جميع أنواع التأشيرة في لوحة تحكم واحدة.',
  'hero.cta': 'عرض لوحة التحكم',
  'hero.secondaryCta': 'إنشاء حساب',
  'hero.stat1': 'دول مراقبة',
  'hero.stat2': 'فئات تأشيرة',
  'hero.stat3': 'قنوات تنبيه',
  'process.title': 'كيف يعمل',
  'process.subtitle': 'عملية بسيطة من 4 خطوات لكي لا تفوت أي موعد',
  'process.step1': 'أنشئ حسابك',
  'process.step1Desc': 'سجل مجاناً واختر الدولة والمدينة ونوع التأشيرة التي ترغب في مراقبتها.',
  'process.step2': 'اختر تنبيهاتك',
  'process.step2Desc': 'فعّل قنوات الإشعار التي تختارها: تيليجرام، الرسائل القصيرة، البريد الإلكتروني أو الإشعارات.',
  'process.step3': 'مراقبة تلقائية',
  'process.step3Desc': 'نراقب نظامنا باستمرار توفر المواعيد عبر تكاملات مصرح بها.',
  'process.step4': 'استقبل تنبيهاتك',
  'process.step4Desc': 'بمجرد توفر موعد، تتلقى إشعاراً فورياً على جميع قنواتك.',
  'visaTypes.title': 'أنواع التأشيرات المراقبة',
  'visaTypes.subtitle': 'نراقب المواعيد لجميع فئات التأشيرة التالية',
  'contact.title': 'اتصل بنا',
  'contact.subtitle': 'لديك سؤال؟ فريقنا هنا لمساعدتك',
  'contact.phone': 'الهاتف',
  'contact.whatsapp': 'واتساب',
  'contact.email': 'البريد الإلكتروني',
  'dashboard.title': 'لوحة تحكم المواعيد',
  'dashboard.subtitle': 'توفر المواعيد حسب الدولة والمدينة وفئة التأشيرة',
  'dashboard.country': 'الدولة',
  'dashboard.city': 'المدينة',
  'dashboard.category': 'الفئة',
  'dashboard.status': 'الحالة',
  'dashboard.lastChecked': 'آخر فحص',
  'dashboard.nextCheck': 'الفحص القادم',
  'dashboard.history': 'السجل',
  'dashboard.screenshot': 'لقطة شاشة',
  'dashboard.noData': 'لا توجد بيانات متاحة',
  'dashboard.allCountries': 'جميع الدول',
  'dashboard.allCities': 'جميع المدن',
  'dashboard.allCategories': 'جميع الفئات',
  'dashboard.filterByCountry': 'تصفية حسب الدولة',
  'dashboard.filterByCity': 'تصفية حسب المدينة',
  'dashboard.filterByCategory': 'تصفية حسب الفئة',
  'status.available': 'متاح',
  'status.notAvailable': 'غير متاح',
  'status.verificationSuccessful': 'تم التحقق — لا مواعيد متاحة',
  'status.accessUnavailable': 'الوصول غير متاح',
  'status.checking': 'جاري الفحص',
  'status.blockedCaptcha': 'محظور بواسطة CAPTCHA',
  'status.blockedMfa': 'محظور بواسطة MFA',
  'status.loginRequired': 'تسجيل الدخول مطلوب',
  'status.blockedAccess': 'الوصول محظور (Cloudflare)',
  'status.loginFailed': 'فشل تسجيل الدخول',
  'status.errorStatus': 'خطأ',
  'settings.title': 'إعداداتي',
  'settings.subtitle': 'إدارة ملفك الشخصي وتفضيلات التنبيه',
  'settings.profile': 'الملف الشخصي',
  'settings.fullName': 'الاسم الكامل',
  'settings.phone': 'الهاتف',
  'settings.telegramId': 'معرف تيليجرام',
  'settings.language': 'اللغة المفضلة',
  'settings.subscriptions': 'اشتراكات التنبيه الخاصة بي',
  'settings.addSubscription': 'إضافة اشتراك',
  'settings.selectCountry': 'اختر الدولة',
  'settings.selectCity': 'اختر المدينة',
  'settings.selectCategory': 'اختر الفئة',
  'settings.alertActive': 'التنبيهات مفعلة',
  'settings.channels': 'قنوات الإشعار',
  'settings.channelTelegram': 'تيليجرام',
  'settings.channelSms': 'الرسائل القصيرة',
  'settings.channelEmail': 'البريد الإلكتروني',
  'settings.channelPush': 'الإشعارات',
  'settings.save': 'حفظ',
  'settings.saved': 'تم حفظ التغييرات',
  'settings.noSubscriptions': 'لا توجد اشتراكات. أضف واحداً لبدء استلام التنبيهات.',
  'settings.delete': 'حذف',
  'alerts.title': 'سجل التنبيهات',
  'alerts.subtitle': 'جميع التنبيهات التي تلقيتها',
  'alerts.empty': 'لم تتلق أي تنبيه بعد. ستتلقى إشعارات هنا بمجرد توفر موعد.',
  'alerts.date': 'التاريخ',
  'alerts.status': 'الحالة',
  'alerts.channels': 'القنوات',
  'admin.title': 'لوحة تحكم المدير',
  'admin.subtitle': 'إدارة المستخدمين والدول والفئات والحالات',
  'admin.users': 'المستخدمون',
  'admin.countries': 'الدول والمدن',
  'admin.categories': 'فئات التأشيرة',
  'admin.statuses': 'حالات المواعيد',
  'admin.notifications': 'إعدادات الإشعارات',
  'admin.statistics': 'الإحصائيات',
  'admin.activity': 'النشاط الأخير',
  'admin.totalUsers': 'إجمالي المستخدمين',
  'admin.totalSubscriptions': 'الاشتراكات النشطة',
  'admin.totalAlerts': 'التنبيهات المرسلة',
  'admin.activeStatuses': 'الحالات النشطة',
  'admin.manageStatuses': 'إدارة الحالات',
  'admin.updateStatus': 'تحديث الحالة',
  'admin.addCountry': 'إضافة دولة',
  'admin.addCity': 'إضافة مدينة',
  'admin.addCategory': 'إضافة فئة',
  'admin.countryName': 'اسم الدولة',
  'admin.countryCode': 'رمز الدولة',
  'admin.cityName': 'اسم المدينة',
  'admin.categoryNameAr': 'الاسم بالعربية',
  'admin.categoryNameFr': 'الاسم بالفرنسية',
  'admin.activate': 'تفعيل',
  'admin.deactivate': 'إلغاء التفعيل',
  'admin.save': 'حفظ',
  'auth.login': 'تسجيل الدخول',
  'auth.register': 'التسجيل',
  'auth.email': 'البريد الإلكتروني',
  'auth.password': 'كلمة المرور',
  'auth.fullName': 'الاسم الكامل',
  'auth.loginButton': 'تسجيل الدخول',
  'auth.registerButton': 'إنشاء حساب',
  'auth.noAccount': 'ليس لديك حساب؟',
  'auth.haveAccount': 'مسجل بالفعل؟',
  'auth.loginHere': 'سجل دخولك',
  'auth.registerHere': 'أنشئ حساباً',
  'auth.error': 'حدث خطأ',
  'auth.loginSuccess': 'تم تسجيل الدخول بنجاح',
  'auth.registerSuccess': 'تم إنشاء الحساب بنجاح',
  'footer.rights': 'جميع الحقوق محفوظة',
  'footer.disclaimer': 'منصة مراقبة مصرح بها. نحن لا نتجاوز أنظمة التحقق أو قيود الوصول.',
  'common.loading': 'جاري التحميل...',
  'common.error': 'خطأ',
  'common.save': 'حفظ',
  'common.cancel': 'إلغاء',
  'common.delete': 'حذف',
  'common.add': 'إضافة',
  'common.edit': 'تعديل',
  'common.back': 'رجوع',
  'common.search': 'بحث',
  'common.confirm': 'تأكيد',
  'common.close': 'إغلاق',
  'common.yes': 'نعم',
  'common.no': 'لا',
  'nav.monitoring': 'مراقبة تلقائية',
  'nav.clientAccounts': 'حسابات العملاء',
  'monitoring.title': 'المراقبة التلقائية',
  'monitoring.subtitle': 'مراقبة تلقائية للمواعيد عبر Cloudflare Workers و Browser Run',
  'monitoring.clientAccounts': 'حسابات TLScontact للعملاء',
  'monitoring.jobs': 'مهام المراقبة',
  'monitoring.approvals': 'موافقات الحجز',
  'monitoring.addAccount': 'إضافة حساب عميل',
  'monitoring.accountLabel': 'اسم الحساب',
  'monitoring.tlscontactEmail': 'بريد TLScontact',
  'monitoring.tlscontactPassword': 'كلمة مرور TLScontact',
  'monitoring.accountNotes': 'ملاحظات',
  'monitoring.noAccounts': 'لا توجد حسابات عملاء. أضف حساباً لبدء المراقبة.',
  'monitoring.noJobs': 'لا توجد مهام مراقبة. ابدأ المراقبة من حساب عميل.',
  'monitoring.noApprovals': 'لا توجد موافقات معلقة.',
  'monitoring.startMonitoring': 'بدء المراقبة',
  'monitoring.stopMonitoring': 'إيقاف المراقبة',
  'monitoring.runCheck': 'تشغيل فحص',
  'monitoring.checkInterval': 'فترة الفحص (ثواني)',
  'monitoring.lastRun': 'آخر فحص',
  'monitoring.nextRun': 'الفحص القادم',
  'monitoring.appointmentFound': 'تم العثور على موعد',
  'monitoring.noAppointment': 'لا يوجد موعد متاح',
  'monitoring.blockedCaptcha': 'محظور بواسطة CAPTCHA — يتطلب تدخل يدوي',
  'monitoring.blockedMfa': 'محظور بواسطة MFA — يتطلب تدخل يدوي',
  'monitoring.loginFailed': 'فشل تسجيل الدخول — تحقق من البيانات',
  'monitoring.statusIdle': 'خامل',
  'monitoring.statusRunning': 'جاري',
  'monitoring.statusPaused': 'متوقف مؤقتاً',
  'monitoring.statusError': 'خطأ',
  'monitoring.statusStopped': 'متوقف',
  'monitoring.approveBooking': 'الموافقة على الحجز',
  'monitoring.rejectBooking': 'رفض',
  'monitoring.approvalPending': 'قيد الانتظار',
  'monitoring.approvalApproved': 'تمت الموافقة',
  'monitoring.approvalRejected': 'مرفوض',
  'monitoring.approvalExpired': 'منتهي الصلاحية',
  'monitoring.approvalBooked': 'محجوز',
  'monitoring.appointmentDetails': 'تفاصيل الموعد',
  'monitoring.runHistory': 'سجل الفحوصات',
  'monitoring.noRuns': 'لم يتم إجراء أي فحص.',
  'monitoring.manualBookingRequired': 'الحجز يتطلب تدخل يدوي بعد الموافقة.',
  'monitoring.credentialsEncrypted': 'البيانات مشفرة ومخزنة بأمان',
  'monitoring.securityNotice': 'بيانات TLScontact مشفرة ولا يتم كشفها في الواجهة أو السجلات. المراقبة للقراءة فقط ولا تتجاوز CAPTCHA أو MFA أو قيود الوصول.',
  'monitoring.duration': 'المدة',
  'monitoring.seconds': 'ثواني',
  'monitoring.start': 'بدء',
  'monitoring.stop': 'إيقاف',
  'monitoring.approve': 'موافقة',
  'monitoring.reject': 'رفض',
  'calendar.today': 'اليوم',
  'calendar.months.january': 'يناير',
  'calendar.months.february': 'فبراير',
  'calendar.months.march': 'مارس',
  'calendar.months.april': 'أبريل',
  'calendar.months.may': 'مايو',
  'calendar.months.june': 'يونيو',
  'calendar.months.july': 'يوليو',
  'calendar.months.august': 'أغسطس',
  'calendar.months.september': 'سبتمبر',
  'calendar.months.october': 'أكتوبر',
  'calendar.months.november': 'نوفمبر',
  'calendar.months.december': 'ديسمبر',
  'calendar.days.mon': 'إثن',
  'calendar.days.tue': 'ثلا',
  'calendar.days.wed': 'أرب',
  'calendar.days.thu': 'خمي',
  'calendar.days.fri': 'جمع',
  'calendar.days.sat': 'سبت',
  'calendar.days.sun': 'أحد',
  'calendar.prevMonth': 'الشهر السابق',
  'calendar.nextMonth': 'الشهر التالي',
  'calendar.appointmentsOn': 'مواعيد في',
  'calendar.noAppointments': 'لا توجد مواعيد',
  'calendar.date': 'التاريخ',
  'calendar.time': 'الوقت',
  'calendar.center': 'المركز',
  'calendar.category': 'الفئة',
  'calendar.status': 'الحالة',
  'calendar.notes': 'ملاحظات',
  'status.pending': 'قيد الانتظار',
  'status.unavailable': 'غير متاح',
  'admin.appointments': 'مواعيد يدوية',
  'admin.addAppointment': 'إضافة موعد',
  'admin.editAppointment': 'تعديل الموعد',
  'admin.appointmentDate': 'تاريخ الموعد',
  'admin.appointmentTime': 'وقت الموعد',
  'admin.appointmentCenter': 'مركز TLScontact',
  'admin.appointmentStatus': 'حالة الموعد',
  'admin.appointmentNotes': 'ملاحظات (اختياري)',
  'admin.noAppointments': 'لا توجد مواعيد يدوية. أضف موعداً لعرضه على التقويم.',
  'admin.deleteAppointment': 'حذف',
  'admin.confirmDeleteAppointment': 'هل تريد حقاً حذف هذا الموعد؟',
  'settings.telegram': 'إشعارات تيليجرام',
  'settings.telegramEnabled': 'تفعيل إشعارات تيليجرام',
  'settings.telegramChatId': 'معرف المحادثة على تيليجرام',
  'settings.telegramDescription': 'استقبل تنبيهات فورية على تيليجرام بمجرد توفر موعد.',
  'settings.telegramBotInfo': 'لتفعيل تيليجرام، ابدأ محادثة مع البوت الخاص بنا وأدخل معرف المحادثة أدناه.',
  'admin.telegram': 'إشعارات تيليجرام',
  'telegram.title': 'إشعارات تيليجرام',
  'telegram.subtitle': 'قم بإعداد بوت تيليجرام لاستقبال التنبيهات التلقائية',
  'telegram.botToken': 'رمز بوت تيليجرام',
  'telegram.botTokenHelp': 'أنشئ بوت عبر @BotFather على تيليجرام والصق الرمز هنا. يُخزن الرمز على الخادم فقط.',
  'telegram.chatId': 'معرف المحادثة على تيليجرام',
  'telegram.chatIdHelp': 'معرف المحادثة مُعد في ملفك الشخصي (الإعدادات > الملف الشخصي).',
  'telegram.chatIdFromProfile': 'مُعد في ملفك الشخصي — راجع الإعدادات',
  'telegram.enableNotifications': 'تفعيل إشعارات تيليجرام',
  'telegram.saveSettings': 'حفظ الإعدادات',
  'telegram.sendTest': 'إرسال رسالة تجريبية',
  'telegram.testSuccess': 'تم إرسال الرسالة التجريبية بنجاح! تحقق من تيليجرام.',
  'telegram.testFailed': 'فشل إرسال الرسالة التجريبية. تحقق من الرمز ومعرف المحادثة.',
  'telegram.connected': 'متصل',
  'telegram.disconnected': 'غير متصل',
  'telegram.botActive': 'البوت نشط ويعمل',
  'telegram.noToken': 'لم يتم تكوين رمز البوت. أضفه أدناه.',
  'telegram.invalidToken': 'رمز غير صالح. تحقق من الرمز عبر @BotFather.',
  'telegram.checkConfig': 'تحقق من إعدادات البوت ومعرف المحادثة.',
  'telegram.refresh': 'تحديث',
  'telegram.noSettings': 'لا توجد إعدادات إشعار.',
  'telegram.securityTitle': 'أمان تيليجرام',
  'telegram.securityPoint1': 'يُخزن رمز البوت على الخادم ولا يُكشف في الواجهة.',
  'telegram.securityPoint2': 'تُرسل التنبيهات فقط عند اكتشاف موعد جديد متاح.',
  'telegram.securityPoint3': 'تُمنع التنبيهات المكررة تلقائياً عبر سجل التنبيهات.',
  'telegram.securityPoint4': 'إعدادات تيليجرام محمية بمصادقة المدير.',
  'telegram.chatIds': 'معرفات المحادثة على تيليجرام',
  'telegram.chatIdsHelp': 'أدخل معرفاً واحداً أو أكثر مفصولة بفواصل. مثال: 123456789,987654321. استخدم @userinfobot على تيليجرام للحصول على معرفك.',
  'telegram.testConnection': 'اختبار الاتصال',
  'telegram.testAlert': 'إرسال تنبيه تجريبي',
  'telegram.testAlertSuccess': 'تم إرسال التنبيه التجريبي بنجاح! تحقق من تيليجرام.',
  'telegram.testAlertFailed': 'فشل إرسال التنبيه التجريبي. تحقق من الرمز ومعرفات المحادثة.',
  'telegram.saving': 'جار الحفظ...',
  'telegram.testing': 'جار الإرسال...',
  'telegram.checking': 'جار الفحص...',
  'telegram.noChatIds': 'لم يتم تكوين معرف محادثة. أضف واحداً على الأقل أدناه.',
  'telegram.invalidChatIds': 'معرفات محادثة غير صالحة. استخدم أرقاماً مفصولة بفواصل.',
  'telegram.connectionSuccess': 'تم الاتصال بنجاح ببوت تيليجرام',
  'telegram.connectionFailed': 'فشل الاتصال ببوت تيليجرام',
  'telegram.savedSuccess': 'تم حفظ إعدادات تيليجرام بنجاح',
  'telegram.alertSentTo': 'تم إرسال التنبيه إلى {count} مستلم',
  'telegram.recipients': 'مستلمين',
  'bot.title': 'روبوت المراقبة',
  'bot.subtitle': 'مراقبة تلقائية لمواعيد TLScontact',
  'bot.start': 'تشغيل الروبوت',
  'bot.stop': 'إيقاف الروبوت',
  'bot.running': 'يعمل',
  'bot.stopped': 'متوقف',
  'bot.error': 'خطأ',
  'bot.status': 'حالة الروبوت',
  'bot.lastCheck': 'آخر فحص',
  'bot.nextCheck': 'الفحص القادم',
  'bot.totalChecks': 'إجمالي الفحوصات',
  'bot.totalAppointments': 'المواعيد الموجودة',
  'bot.monitoredCategories': 'الفئات المراقبة',
  'bot.checkInterval': 'فترة الفحص',
  'bot.starting': 'جار التشغيل...',
  'bot.stopping': 'جار الإيقاف...',
  'bot.startSuccess': 'تم تشغيل الروبوت بنجاح',
  'bot.stopSuccess': 'تم إيقاف الروبوت',
  'bot.startError': 'خطأ في تشغيل الروبوت',
  'bot.stopError': 'خطأ في إيقاف الروبوت',
  'bot.runCheckNow': 'فحص الآن',
  'bot.checkRunning': 'جار الفحص...',
  'bot.noJobsConfigured': 'لا توجد فئات مُعدة للمراقبة',
  'bot.lastError': 'آخر خطأ',
  'bot.continuesRunning': 'يستمر الروبوت في العمل حتى عند إغلاق هذه الصفحة',
  'bot.realAlertsOnly': 'فقط المواعيد الحقيقية تطلق التنبيه. الرسائل التجريبية محددة كاختبارات.',
  'bot.testConnection': 'اختبار الاتصال',
  'bot.credsNotConfigured': 'بيانات TLScontact غير مُعدة — لا يمكن للروبوت الوصول إلى تقويم المواعيد.',
  'bot.credsConfigured': 'بيانات TLScontact مُعدة',
};

export const translations: Translations = { fr, ar };

export function translate(lang: Language, key: TranslationKey): string {
  return translations[lang][key] ?? key;
}
