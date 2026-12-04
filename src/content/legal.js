const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

export const LEGAL_META = {
  operator: 'KnuckleWarStudios',
  brand: 'SHOKD',
  version: '1.0',
  jurisdiction: 'North Carolina, United States',
  contactEmail: 'knucklewarstudios@gmail.com',
  site: 'https://shokd.db.app',
  minimumAge: 13,
};

export const LEGAL_DOCS = [
  {
    slug: 'terms',
    title: 'Terms of Service',
    subtitle: 'Terms of Service and Game License',
    summary:
      'The agreement between you and KnuckleWarStudios for playing SHOKD, including accounts, fair play, virtual items and liability.',
    sections: [
      {
        heading: '1. Acceptance',
        body: [
          'Welcome to SHOKD, an online tactical collectible card game.',
          'These Terms of Service govern access to and use of SHOKD, including its website, game client, accounts, multiplayer services, tournaments, community features and related services.',
          'By creating an account or using SHOKD, you agree to these Terms. If you do not agree, you must not use the service.',
        ],
      },
      {
        heading: '2. Eligibility',
        body: [
          'SHOKD is intended for individuals aged 13 or older.',
          'By registering, you confirm that you are at least 13 years old and have the legal capacity to agree to these Terms. Users under 13 are not permitted to create accounts or use SHOKD.',
          'You must provide accurate registration information and must not misrepresent your age.',
        ],
      },
      {
        heading: '3. Accounts',
        body: ['You are responsible for:'],
        bullets: [
          'Maintaining the confidentiality of your login credentials.',
          'Activities performed through your account.',
          'Providing accurate account information.',
          'Notifying us of suspected unauthorised access.',
        ],
        after: [
          'Accounts must not be sold, transferred, shared for competitive advantage, or used to impersonate another person.',
          'We may suspend accounts where necessary to protect the service or enforce these Terms.',
        ],
      },
      {
        heading: '4. License to Use SHOKD',
        body: [
          'We grant you a limited, personal, non-exclusive, non-transferable, revocable licence to access and use SHOKD for personal entertainment.',
          'You may not:',
        ],
        bullets: [
          'Copy, redistribute or commercially exploit the game.',
          'Reverse engineer or attempt to extract protected source code, except where applicable law permits.',
          'Interfere with servers or security systems.',
          'Use bots, exploits, cheats or unauthorised automation.',
          'Circumvent restrictions or access controls.',
        ],
        after: ['All rights not expressly granted remain reserved.'],
      },
      {
        heading: '5. Game Content and Intellectual Property',
        body: [
          'SHOKD and its original protected content, including software, visual identity, written material, game interface and original creative assets, belong to the operator or its respective licensors.',
          'Game mechanics and general ideas are not claimed as exclusive property merely because they are used in SHOKD.',
          'Players receive no ownership interest in the underlying game or its intellectual property.',
        ],
      },
      {
        heading: '6. Player Conduct',
        body: ['Players must not:'],
        bullets: [
          'Harass, threaten or intimidate others.',
          'Engage in hate speech or targeted abuse.',
          'Impersonate staff or other players.',
          'Exploit bugs or manipulate competitive results.',
          'Distribute malware or harmful links.',
          'Use chat or profiles for unlawful purposes.',
          'Circumvent moderation or account restrictions.',
        ],
        after: ['Additional requirements are set out in the Community Guidelines.'],
      },
      {
        heading: '7. Multiplayer and Competitive Play',
        body: [
          'Players must participate fairly.',
          'We may investigate suspicious activity, manipulate either outcomes or rankings, and take appropriate action against cheating, match manipulation, collusion, exploitation or abuse.',
          'Game modes, balance, matchmaking, maps, cards and other gameplay features may change over time.',
        ],
      },
      {
        heading: '8. Virtual Items and Rewards',
        body: [
          'SHOKD may provide virtual cards, credits, crates, achievements, rankings and other in-game rewards. Unless expressly stated otherwise:',
        ],
        bullets: [
          'Virtual items are licensed for use within SHOKD.',
          'Virtual items have no guaranteed monetary value.',
          'Virtual items cannot be exchanged for cash.',
          'Accounts and virtual items cannot be sold or transferred.',
          'We may adjust game balance, rewards and virtual item availability.',
        ],
        after: [
          'At initial launch, SHOKD does not offer real-money purchases of virtual items. Any future introduction of purchases will be accompanied by appropriate updated terms, pricing disclosures and refund policies.',
        ],
      },
      {
        heading: '9. Tournaments',
        body: [
          'Tournaments are governed by the published Tournament Rules.',
          'At initial launch, tournament rewards are limited to in-game rewards with no monetary or cash-equivalent prize.',
          'We may modify or cancel tournaments where necessary to address technical issues, misconduct or operational circumstances.',
        ],
      },
      {
        heading: '10. Player Content',
        body: [
          'Players may submit usernames, profile information, chat messages and other content.',
          'You retain ownership of content you own, subject to any third-party rights.',
          'You grant the operator a non-exclusive, worldwide, royalty-free licence to host, store, display, reproduce and transmit that content as reasonably necessary to operate, secure, moderate and promote SHOKD.',
          'This licence ends when the relevant content is deleted, subject to legitimate retention requirements, backups and applicable law.',
          'You represent that you have the rights necessary to submit the content.',
        ],
      },
      {
        heading: '11. Enforcement',
        body: [
          'We may remove content, restrict features, suspend accounts or terminate access for violations of these Terms.',
          'We will consider the seriousness of the violation and relevant circumstances. Where practical, we may provide notice and an opportunity to appeal.',
          'We reserve the right to act immediately where necessary to protect players, the platform or legal compliance.',
        ],
      },
      {
        heading: '12. Availability and Changes',
        body: [
          'SHOKD is provided as an evolving online service. We do not guarantee uninterrupted availability.',
          'Features, game content and services may be modified, suspended or discontinued. We will make reasonable efforts to communicate significant changes.',
        ],
      },
      {
        heading: '13. Disclaimers',
        body: [
          'To the extent permitted by law, SHOKD is provided on an "as available" and "as is" basis.',
          'We disclaim warranties not expressly provided by law, including implied warranties of merchantability, fitness for a particular purpose and non-infringement.',
          'Nothing in these Terms excludes rights that cannot legally be excluded.',
        ],
      },
      {
        heading: '14. Limitation of Liability',
        body: [
          'To the maximum extent permitted by applicable law, the operator will not be liable for indirect, incidental, special, consequential or punitive damages, including loss of profits, data or goodwill.',
          'Nothing in these Terms limits liability where such limitation is prohibited by law, including liability for fraud or intentional misconduct where applicable.',
        ],
      },
      {
        heading: '15. Indemnification',
        body: [
          'To the extent permitted by law, you agree to be responsible for claims arising from your unlawful conduct, infringement of third-party rights or material violation of these Terms.',
          'This section does not apply where prohibited by law.',
        ],
      },
      {
        heading: '16. Termination',
        body: [
          'You may stop using SHOKD at any time.',
          'We may suspend or terminate accounts for violations of these Terms or where necessary for security, legal or operational reasons.',
          `You can delete your account yourself from your profile page, or request deletion by writing to ${LEGAL_META.contactEmail}.`,
        ],
      },
      {
        heading: '17. Governing Law',
        body: [
          'These Terms are governed by the laws of North Carolina, United States, without regard to conflict-of-law principles.',
        ],
      },
      {
        heading: '18. Changes to These Terms',
        body: [
          'We may update these Terms as SHOKD evolves.',
          'Material changes will be communicated through the website, game or another appropriate channel.',
          'Continued use after the effective date of an updated agreement constitutes acceptance where legally permitted.',
        ],
      },
      {
        heading: '19. Contact',
        body: [
          `${LEGAL_META.operator}, doing business as ${LEGAL_META.brand}`,
          LEGAL_META.contactEmail,
        ],
      },
    ],
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    subtitle: 'How SHOKD handles player information',
    summary:
      'What we collect, how we use it, who processes it, how long we keep it, and how to delete your account.',
    sections: [
      {
        heading: '1. Introduction',
        body: [
          `${LEGAL_META.operator}, operating SHOKD, collects, uses, stores and discloses information when players use SHOKD as described in this policy.`,
          'We are committed to protecting player privacy and handling personal information responsibly.',
        ],
      },
      {
        heading: '2. Information We Collect',
        body: ['We only collect information necessary for legitimate operational purposes.'],
        bullets: [
          'Account information: email address, username, authentication identifiers and account creation information.',
          'Game information: match history, game statistics, card collection, achievements, rankings, tournament participation and player preferences.',
          'Community information: chat messages, profile information, user-generated content, reports and moderation records.',
          'Technical information: IP addresses, device and browser information, session information, diagnostic and error logs, and security-related activity.',
        ],
      },
      {
        heading: '3. How We Use Information',
        body: ['Information may be used to:'],
        bullets: [
          'Create and maintain player accounts.',
          'Operate multiplayer services.',
          'Maintain player collections and progression.',
          'Provide matchmaking and tournaments.',
          'Enable community features.',
          'Prevent cheating and abuse.',
          'Maintain security.',
          'Diagnose technical problems.',
          'Respond to support requests.',
          'Meet legal obligations.',
        ],
      },
      {
        heading: '4. Service Providers',
        body: [
          'SHOKD may rely on third-party providers for hosting, authentication, analytics, communications and other operational services.',
          'SHOKD runs on the Base44 platform, which provides application hosting, authentication, database storage and file storage, and processes this information on our behalf to operate the service.',
        ],
      },
      {
        heading: '5. Public Information',
        body: [
          'Usernames, profile information, rankings, achievements and other game information may be visible to other players depending on the relevant feature and privacy settings.',
          'Players should not publish sensitive personal information in public profiles or chat.',
        ],
      },
      {
        heading: '6. Data Retention',
        body: [
          'Information will be retained only for as long as reasonably necessary for the purposes described in this policy, subject to legal, security, dispute-resolution and legitimate operational requirements.',
          'When you delete your account, the information you provided is removed from SHOKD and is no longer accessible in the game.',
        ],
      },
      {
        heading: '7. Account Deletion',
        body: [
          'You can delete your account at any time from your profile page:',
          `${LEGAL_META.site}/profile`,
          'Deleting your account removes your account and the game data attached to it. Where a record must be kept for legal, security or dispute-resolution reasons, we will explain what is retained and why.',
        ],
      },
      {
        heading: "8. Children's Privacy",
        body: [
          'SHOKD is intended for users aged 13 and older. We do not knowingly permit children under 13 to create accounts or use the service.',
          'If we discover that we have collected personal information from a child under 13, we will take appropriate steps to investigate, restrict further collection and delete the information where legally required.',
          `Parents or guardians may contact us at ${LEGAL_META.contactEmail}.`,
        ],
      },
      {
        heading: '9. Security',
        body: [
          'We use reasonable administrative, technical and organisational safeguards to protect personal information.',
          'No internet-based service can guarantee absolute security.',
        ],
      },
      {
        heading: '10. Cookies and Similar Technologies',
        body: [
          'SHOKD and its service providers may use cookies, local storage or similar technologies for authentication, preferences, security and service functionality.',
          'The game uses your browser storage to remember your sign-in session, your saved deck, your match preferences and your music setting.',
        ],
      },
      {
        heading: '11. Privacy Rights',
        body: [
          'Depending on applicable law, you may have rights to access, correct, delete or obtain information about your personal data.',
          `Requests may be submitted to ${LEGAL_META.contactEmail}.`,
        ],
      },
      {
        heading: '12. Changes',
        body: [
          "We may update this policy as SHOKD's features and legal requirements evolve. Material changes will be communicated through an appropriate channel.",
        ],
      },
      {
        heading: '13. Contact',
        body: [LEGAL_META.operator, LEGAL_META.contactEmail],
      },
    ],
  },
  {
    slug: 'community-guidelines',
    title: 'Community Guidelines',
    subtitle: 'How players are expected to behave',
    summary:
      'Respect, fair competition, chat rules, reporting exploits, enforcement and appeals.',
    sections: [
      {
        heading: 'Our Community',
        body: [
          'SHOKD is built around competitive strategy, creativity and community.',
          'Players should be able to compete, communicate and participate without harassment or abuse.',
        ],
      },
      {
        heading: '1. Respect Other Players',
        body: ['Do not engage in:'],
        bullets: [
          'Harassment.',
          'Threats.',
          'Hate speech.',
          'Targeted intimidation.',
          'Doxxing or sharing private information.',
          'Impersonation.',
        ],
      },
      {
        heading: '2. Fair Competition',
        body: ['Do not:'],
        bullets: [
          'Cheat or exploit bugs.',
          'Manipulate rankings.',
          'Use unauthorised automation.',
          'Collude to manipulate match outcomes.',
          'Abuse matchmaking or tournament systems.',
        ],
      },
      {
        heading: '3. Chat and User Content',
        body: ['Do not distribute:'],
        bullets: [
          'Malware or malicious links.',
          'Spam.',
          'Unlawful content.',
          'Explicit threats.',
          "Content that infringes another person's rights.",
        ],
      },
      {
        heading: '4. Exploit Reporting',
        body: [
          'Players are encouraged to report bugs and exploits responsibly rather than abusing them.',
          `Reports should be submitted through ${LEGAL_META.contactEmail}.`,
        ],
      },
      {
        heading: '5. Enforcement',
        body: ['Depending on severity, violations may result in:'],
        bullets: [
          'Warning.',
          'Chat restriction.',
          'Feature restriction.',
          'Temporary suspension.',
          'Permanent account termination.',
        ],
      },
      {
        heading: '6. Appeals',
        body: [
          `Players may appeal moderation decisions through ${LEGAL_META.contactEmail}.`,
          'We may review evidence and reconsider decisions where appropriate.',
        ],
      },
    ],
  },
  {
    slug: 'tournament-rules',
    title: 'Tournament Rules',
    subtitle: 'Rules for competitive SHOKD events',
    summary:
      'Eligibility, registration, fair play, formats, match integrity, technical issues, rewards and disqualification.',
    sections: [
      {
        heading: '1. Eligibility',
        body: ['Players must:'],
        bullets: [
          'Have an eligible SHOKD account.',
          'Be at least 13 years old.',
          'Meet any additional event-specific requirements.',
        ],
      },
      {
        heading: '2. Registration',
        body: [
          'Registration must be completed through the designated tournament interface.',
          'Players must not register multiple accounts to gain an unfair advantage.',
        ],
      },
      {
        heading: '3. Fair Play',
        body: [
          'Cheating, match manipulation, unauthorised automation and deliberate exploitation are prohibited.',
        ],
      },
      {
        heading: '4. Tournament Formats',
        body: ['Tournament formats may include:'],
        bullets: [
          'Single elimination.',
          'Double elimination.',
          'Swiss.',
          'Round robin.',
          'Group points.',
        ],
        after: ['The specific format will be displayed for each event.'],
      },
      {
        heading: '5. Match Integrity',
        body: [
          'Players must follow match instructions and participate honestly.',
          'Where a dispute occurs, the operator may review available match records and other relevant evidence.',
        ],
      },
      {
        heading: '6. Disconnections and Technical Issues',
        body: [
          'Technical problems will be handled according to the event-specific rules and available game records.',
          'We reserve the right to replay, reschedule or cancel affected matches when appropriate.',
        ],
      },
      {
        heading: '7. Rewards',
        body: [
          'At launch, tournament rewards consist only of in-game items, credits, achievements or other digital rewards.',
          'No cash prizes or guaranteed monetary rewards are offered.',
        ],
      },
      {
        heading: '8. Disqualification',
        body: ['Players may be disqualified for:'],
        bullets: [
          'Cheating.',
          'Impersonation.',
          'Collusion.',
          'Match manipulation.',
          'Serious misconduct.',
          'Material violations of the Terms of Service.',
        ],
      },
      {
        heading: '9. Final Decisions',
        body: [
          'Tournament administrators may make reasonable decisions to preserve fairness and competitive integrity.',
          'Event-specific rules may supplement these rules but cannot override applicable law.',
        ],
      },
    ],
  },
  {
    slug: 'copyright',
    title: 'Copyright & DMCA',
    subtitle: 'Copyright and DMCA complaint policy',
    summary:
      'How to report infringing content, counter-notifications, repeat infringers and the designated agent.',
    sections: [
      {
        heading: '1. Reporting Copyright Infringement',
        body: [
          'SHOKD respects intellectual property rights.',
          'If you believe content hosted on SHOKD infringes your copyright, you may submit a written notice containing:',
        ],
        bullets: [
          'Identification of the copyrighted work.',
          'Identification of the allegedly infringing content.',
          'Information sufficient to locate that content.',
          'Your contact information.',
          'A statement that you have a good-faith belief that the use is unauthorised.',
          'A statement, under penalty of perjury, that the information is accurate and that you are authorised to act for the rights holder.',
          'Your physical or electronic signature.',
        ],
        after: [`Send notices to ${LEGAL_META.contactEmail}.`],
      },
      {
        heading: '2. Counter-Notifications',
        body: [
          'Where applicable, a person whose content has been removed may submit a counter-notification containing the information required by applicable copyright law.',
        ],
      },
      {
        heading: '3. Repeat Infringers',
        body: [
          'SHOKD may terminate accounts of users who repeatedly infringe intellectual property rights.',
        ],
      },
      {
        heading: '4. Designated Agent',
        body: [
          'The operator maintains the contact above as the address for copyright notices and counter-notifications, and registers a designated agent with the U.S. Copyright Office where the law requires it.',
        ],
      },
    ],
  },
];

export const LEGAL_BY_SLUG = Object.fromEntries(LEGAL_DOCS.map((doc) => [doc.slug, doc]));