// =====================================================================
//  CONTENU DU PORTFOLIO
//  Chaque astre = une rubrique. Chaque rubrique = des panneaux posés
//  dans le paysage quand on atterrit sur la planète.
// =====================================================================

const img = (src, alt) => `<figure class="ph"><img src="assets/photos/${src}.jpg" alt="${alt}" loading="lazy" onerror="this.closest('figure').remove()"></figure>`;
const list = items => `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`;

// Bandeau du haut : durée et date en très gros. Panneaux toujours rangés du plus ancien (gauche) au plus récent (droite).
const when = (big, small, kind) => `<div class="when"><b>${big}</b><div><strong>${small}</strong><span>${kind}</span></div></div>`;
const step = (w, h, head, photo, alt, body) => ({ w, h, html: `<div class="board step">${head}<div class="body">${img(photo, alt)}<div>${body}</div></div></div>` });

export const PLANETS = [
  {
    id: 'profil', short: 'Profil', title: 'Qui suis-je ?', world: 'Astre Mathis', body: 'astre',
    ambience: 'lava', accent: '#ffc65c', particles: 'gold',
    panels: [
      { w: 3.7, h: 2.35, html: `
        <div class="board split hero">
          ${img('portrait', 'Portrait de Mathis Guettaf')}
          <div>
            <div class="eyebrow">Bienvenue dans mon univers</div>
            <h2>Mathis Guettaf</h2>
            <p class="big">Étudiant en 3<sup>e</sup> année de BUT Gestion des Entreprises et des Administrations, en double diplôme avec une Licence 3 Comptabilité Contrôle Audit.</p>
            <p>Passionné par la finance et les investissements depuis mon plus jeune âge, j'ai déjà travaillé en agence bancaire et en cabinet d'expertise comptable.</p>
          </div>
        </div>` },
      { w: 3, h: 2.1, html: `
        <div class="board">
          <h3>Mon parcours en chiffres</h3>
          <div class="stats">
            <div><b>4</b><span>expériences professionnelles, dont un stage à venir</span></div>
            <div><b>2</b><span>diplômes préparés en même temps (BUT + Licence)</span></div>
            <div><b>B2</b><span>niveau d'anglais certifié (Linguaskill Business, 2025)</span></div>
          </div>
        </div>` },
      { w: 2.6, h: 2.1, html: `
        <div class="board">
          <h3>En bref</h3>
          ${list(['Portes-lès-Valence (Drôme)', 'Permis B, véhiculé', 'IUT & IAE de Valence', 'Banque · comptabilité · finance'])}
        </div>` },
    ]
  },
  {
    id: 'experiences', short: 'Expériences', title: 'Expériences professionnelles', world: 'Aurum', body: 'aurum',
    ambience: 'city', accent: '#5fb4ff', particles: 'dust',
    panels: [
      step(3.1, 2.35, when('3 semaines', '6 – 24 janvier 2025', 'Stage'), 'compta', 'Documents comptables et calculatrice', `
            <h3>Assistant Comptable</h3>
            <div class="meta">Cabinet Abex Conseil · Expertise comptable</div>
            ${list(['Numérisation et classement des factures', 'Saisie et passage des écritures comptables', 'Lettrage des comptes, préparation de la déclaration de TVA', 'Logiciels Quadra Compta et EBP Compta'])}`),
      step(3.1, 2.35, when('8 semaines', '31 mars – 23 mai 2026', 'Stage'), 'rdv', 'Rendez-vous client', `
            <h3>Chargé de Clientèle Particuliers</h3>
            <div class="meta">Société Générale · Valence (26)</div>
            ${list(['Accueil physique de la clientèle (en partie)', 'Appels entrants et sortants, phoning commercial', 'Conformité et connaissance client (KYC)', 'Produits et procédures bancaires, logiciel Synapse'])}`),
      step(3.1, 2.35, when('9 semaines', '16 juin – 14 août 2026', 'CDD temps plein'), 'banque', 'Façade de banque', `
            <h3>Conseiller Bancaire d'Accueil</h3>
            <div class="meta">Société Générale · Valence (26)</div>
            ${list(['Accueil, orientation et prise en charge de la clientèle en agence', 'Opérations courantes et demandes des clients', 'Orientation vers les conseillers, gestion des flux'])}`),
      step(3.1, 2.35, when('12 semaines', '29 mars – 18 juin 2027', 'Stage à venir'), 'poignee', 'Poignée de main professionnelle', `
            <h3>Assistant Banquier Privé</h3>
            <p class="soon-txt">Informations à venir.</p>`),
    ]
  },
  {
    id: 'formation', short: 'Formation', title: 'Formation & diplômes', world: 'Lexis', body: 'lexis',
    ambience: 'pages', accent: '#c7a6ff', particles: 'pages',
    panels: [
      step(3, 2.3, when('2022 – 2024', 'Baccalauréat', 'Lycée Briffaut'), 'etudes', 'Prise de notes', `
            <h3>Bac STMG</h3>
            <div class="meta">Spécialité Gestion Finance</div>
            <p>Les bases de la gestion, de la comptabilité et de la finance d'entreprise.</p>`),
      step(3.3, 2.3, when('2024 – 2027', 'Double diplôme', 'IUT et IAE de Valence'), 'diplome', 'Remise de diplômes', `
            <h3>BUT GEA<br>& Licence 3 CCA</h3>
            ${list(['BUT Gestion des Entreprises et des Administrations, commencé en 2024 ; aujourd\'hui en 3<sup>e</sup> année, parcours Gestion Comptable, Fiscale et Financière (GC2F)', 'En double diplôme : Licence 3 Comptabilité Contrôle Audit (CCA)'])}`),
      { w: 2.8, h: 2.3, html: `
        <div class="board step">${when('2025', 'Certification', 'Test Linguaskill Business')}
          <div class="body solo"><div>
            <h3>Anglais B2</h3>
            <div class="meta">Linguaskill Business · Cambridge</div>
            <div class="cefr">${['A1','A2','B1','B2','C1','C2'].map(l => `<span class="${l === 'B2' ? 'on' : (['A1','A2','B1'].includes(l) ? 'ok' : '')}">${l}</span>`).join('')}</div>
            <p>Test d'anglais professionnel : je peux échanger avec aisance avec un interlocuteur anglophone.</p>
          </div></div>
        </div>` },
    ]
  },
  {
    id: 'competences', short: 'Compétences', title: 'Compétences & qualités', world: 'Cristalia', body: 'cristalia',
    ambience: 'crystal', accent: '#4fe0d0', particles: 'sparkle',
    panels: [
      { w: 2.9, h: 2.25, html: `
        <div class="board">
          <div class="eyebrow">Janvier 2025 · ce que j'y ai appris</div>
          <h3>Assistant Comptable</h3>
          <div class="quals">
            <div><b>Rigueur et précision</b><span>saisie des écritures, lettrage, TVA : zéro erreur</span></div>
            <div><b>Organisation et méthode</b><span>classement et suivi des dossiers comptables</span></div>
            <div><b>Esprit d'analyse</b><span>comprendre les chiffres derrière chaque dossier</span></div>
          </div>
        </div>` },
      { w: 2.9, h: 2.25, html: `
        <div class="board">
          <div class="eyebrow">Printemps 2026 · ce que j'y ai appris</div>
          <h3>Chargé de Clientèle Particuliers</h3>
          <div class="quals">
            <div><b>Aisance relationnelle</b><span>au guichet comme au téléphone</span></div>
            <div><b>Sens commercial</b><span>sessions de phoning et présentation des produits bancaires</span></div>
            <div><b>Respect de la conformité</b><span>connaissance client (KYC), discrétion et confidentialité</span></div>
          </div>
        </div>` },
      { w: 2.9, h: 2.25, html: `
        <div class="board">
          <div class="eyebrow">Été 2026 · ce que j'y ai appris</div>
          <h3>Conseiller Bancaire d'Accueil</h3>
          <div class="quals">
            <div><b>Sens du service client</b><span>accueillir, écouter et trouver la bonne réponse pour chaque client</span></div>
            <div><b>Gestion des priorités</b><span>gérer les flux et les demandes simultanées en agence</span></div>
            <div><b>Réactivité et adaptabilité</b><span>faire face à des situations variées au quotidien</span></div>
          </div>
        </div>` },
      { w: 3, h: 2.1, html: `
        <div class="board split">${img('data', 'Tableau de bord sur ordinateur')}
          <div>
            <h3>Outils & logiciels</h3>
            <div class="chips"><span>Synapse<small>logiciel bancaire</small></span><span>Quadra Compta</span><span>EBP Compta</span><span>Word</span><span>Excel</span><span>PowerPoint</span></div>
            <div class="eyebrow" style="margin-top:22px">Langue</div>
            <div class="chips"><span>Anglais B2<small>Linguaskill Business</small></span></div>
          </div>
        </div>` },
    ]
  },
  {
    id: 'associatif', short: 'Associatif', title: 'Mon projet associatif', world: 'Arche', body: 'arche',
    ambience: 'meadow', accent: '#8fd46a', particles: 'pollen',
    panels: [
      { w: 3.3, h: 2.35, html: `
        <div class="board split">${img('collecte', 'Stand de collecte au supermarché, avec des caisses de croquettes et de friandises')}
          <div>
            <div class="tag">Collecte en grande surface</div>
            <h3>Remplir les gamelles</h3>
            <p>Avec mon équipe, nous avons tenu des stands dans des grandes surfaces pour récolter de la nourriture pour chiens et chats.</p>
            <p>Une aide concrète pour l'association <b>Truffes et Mistigriffes</b> et les animaux qu'elle protège.</p>
          </div>
        </div>` },
      { w: 3.3, h: 2.35, html: `
        <div class="board poster group">${img('classe', 'Notre équipe dans une salle de classe, devant la présentation projetée au tableau')}
          <div>
            <h3>Parler de l'abandon aux enfants</h3>
            <p>Nous sommes allés dans des classes de CP et de CE1 pour sensibiliser les élèves à l'abandon des animaux.</p>
          </div>
        </div>` },
      { w: 2.8, h: 2.35, html: `
        <div class="board">
          <div class="eyebrow">L'association que nous avons aidée</div>
          <h3>Truffes et Mistigriffes</h3>
          <div class="meta">Protection animale · Bourg-de-Péage et Romans-sur-Isère (26)</div>
          ${list(['Créée en octobre 2024', 'Sauve, soigne et fait adopter chiens, chats et petits animaux', 'Des familles d\'accueil plutôt qu\'un refuge', 'Stérilise et identifie les chats errants'])}
          <a class="more" href="https://truffesetmistigriffes.fr/" target="_blank" rel="noopener">truffesetmistigriffes.fr</a>
        </div>` },
    ]
  },
  {
    id: 'passions', short: 'Passions', title: 'Centres d\'intérêt', world: 'Corallia', body: 'corallia',
    ambience: 'sea', accent: '#ff7aa8', particles: 'spores',
    panels: [
      { w: 2.4, h: 2.3, html: `<div class="board poster">${img('bourse', 'Graphique boursier')}<div><h3>Finance & investissements</h3><p>Une passion depuis mon plus jeune âge.</p></div></div>` },
      { w: 2.4, h: 2.3, html: `<div class="board poster">${img('journal', 'Journaux économiques')}<div><h3>Actualité économique</h3><p>Je suis l'économie et les marchés au quotidien.</p></div></div>` },
      { w: 2.4, h: 2.3, html: `<div class="board poster">${img('sport', 'Salle de musculation')}<div><h3>Sport & musculation</h3><p>Régularité et discipline.</p></div></div>` },
      { w: 2.4, h: 2.3, html: `<div class="board poster">${img('musique', 'Instruments de musique')}<div><h3>Musique</h3><p>Une source d'énergie au quotidien.</p></div></div>` },
    ]
  },
  {
    id: 'contact', short: 'Contact', title: 'Me contacter', world: 'Échos', body: 'echos',
    ambience: 'radio', accent: '#9fdcff', particles: 'snow',
    panels: [
      { w: 3.4, h: 2.3, html: `
        <div class="board contact">
          <div class="eyebrow">Restons en contact</div>
          <h2>Échangeons !</h2>
          <a href="mailto:mathis.guettaf@gmail.com"><span>✉️</span>mathis.guettaf@gmail.com</a>
          <a href="tel:+33769699554"><span>📞</span>07 69 69 95 54</a>
          <div class="line"><span>📍</span>Portes-lès-Valence (26) · Permis B, véhiculé</div>
          <a class="cv" href="CV_Mathis_Guettaf.pdf" download>Télécharger mon CV (PDF)</a>
        </div>` },
    ]
  },
];
