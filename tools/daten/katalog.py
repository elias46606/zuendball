"""Fragen-Katalog ab Etappe 4: jede Frage aus zwei unabhängigen Wikipedia-Listen (de + en), abgeglichen über Wikidata.
Wird von baue_fragen.py eingebunden. Tabellen-Indizes mit tools/daten/erkunde.py gefunden."""
import re
from quelle import abschnitt_html, sektion_nach_name, tabellen, zeilen

DE, EN = 'de.wikipedia.org', 'en.wikipedia.org'

def zahl(r, kopf):
    """Zahl am Anfang der ersten Spalte, deren Kopf mit kopf beginnt (fehlt/Strich = 0)."""
    k = next((k for k in r if k.startswith(kopf)), None)
    if not k: return 0
    z = re.findall(r'\d+', re.sub(r'\[[^\]]*\]', '', r[k][0]).split(',')[0])  # "0 9" (Sortierschlüssel) = 9, "7 [n 1]" = 7
    return int(z[-1]) if z else 0

def L(site, seite, tabs, kopf, filt=None, alle=False, abschnitt=None, roh=False, slash=False):
    """Quelle: Links aus Spalte kopf (Anfang des Spaltenkopfs; None = alle Spalten) der Tabellen tabs.
    alle=True nimmt alle Links der Zelle statt nur des ersten. abschnitt: Abschnittsname (z. B. Kader eines Landes)."""
    tabs = tabs if isinstance(tabs, (list, tuple, range)) else [tabs]
    def f():
        sec = sektion_nach_name(site, seite, abschnitt) if abschnitt else None
        s, rev = abschnitt_html(site, seite, sec)
        T = tabellen(s, roh)
        out = []
        for i in tabs:
            for r in zeilen(T[i]):
                if filt and not filt(r): continue
                ks = list(r) if kopf is None else [next((k for k in r if k.startswith(kopf)), None)]
                for k in ks:
                    if not k or not r[k][1]: continue
                    out += r[k][1] if (alle or kopf is None) else r[k][1][:1]
        if slash: out = [x.split('/', 1)[1] if '/' in x else x for x in out]
        return site, seite + (f'#{abschnitt}' if abschnitt else ''), rev, out
    return f

def U(*qs):
    """Mehrere Quellen derselben Seite/Sprache zu einer Seite zusammenfassen."""
    def f():
        rs = [q() for q in qs]
        return rs[0][0], ' + '.join(r[1] for r in rs), rs[0][2], [x for r in rs for x in r[3]]
    return f

def kader(de_seite, de_tab, de_kopf, en_seite, en_abschnitt, roh=True):
    return (L(EN, en_seite, 0, 'Player', abschnitt=en_abschnitt), L(DE, de_seite, de_tab, de_kopf, roh=roh))

def anz(r, kopf):
    """Größte Zahl (bis 3000) in der ersten Spalte, deren Kopf mit kopf beginnt: "324 (12)" = 324, Sortierschlüssel "0 9" = 9."""
    k = kopf if kopf in r else next((k for k in r if k.startswith(kopf)), None)  # genau zuerst: „Spiele“ soll nicht „Spieler“ treffen
    if not k: return 0
    z = [int(x) for x in re.findall(r'\d+', re.sub(r'\[[^\]]*\]', '', r[k][0])) if int(x) <= 3000]
    return max(z) if z else 0

def A(site, seite, tabs, stopp=('Manager:', 'Head coach:', 'Coach:')):
    """Quelle für Aufstellungen: alle Links in den Tabellen tabs (auch ohne wikitable-Klasse) in Lesereihenfolge.
    Je Tabelle wird beim ersten Text aus stopp aufgehört (en-Aufstellungen: danach kommt der Trainer).
    Schiedsrichter, Trainer und Orte fallen durch den Abgleich mit der zweiten Quelle bzw. die Typprüfung (nur Menschen) heraus."""
    from bs4 import NavigableString
    tabs = tabs if isinstance(tabs, (list, tuple, range)) else [tabs]
    def f():
        s, rev = abschnitt_html(site, seite)
        T = tabellen(s, True)
        out = []
        for i in tabs:
            for x in T[i].descendants:
                if isinstance(x, NavigableString):
                    if stopp and any(w in x for w in stopp): break
                    continue
                if x.name != 'a' or not x.get('href', '').startswith('/wiki/'): continue
                h = x['href'][6:]
                if ':' in h or x.find_parent('sup') or not x.get_text(strip=True): continue
                out.append(x.get('title') or h)
        return site, seite, rev, out
    return f

def katalog(frage):
    # ---------------- Deutschland: Vereine und Wettbewerbe ----------------
    frage('dfb-pokal-sieger', 'Nenn einen Verein, der den DFB-Pokal gewonnen hat', 'kenner', 'verein',
          L(EN, 'List of DFB-Pokal finals', 1, 'Club', lambda r: zahl(r, 'Winners') > 0),
          L(DE, 'Liste der DFB-Pokal-Endspiele', [0, 1], 'Sieger'), hinweis='Männer, seit 1935, inklusive Tschammerpokal')
    frage('bl-vereine', 'Nenn einen Verein, der schon mal in der Bundesliga gespielt hat', 'kenner', 'verein',
          L(EN, 'All-time Bundesliga table', 1, 'Club'), L(DE, 'Ewige Tabelle der Fußball-Bundesliga', 0, 'Verein'), hinweis='Männer, seit 1963/64')
    frage('bl-gruender', 'Nenn einen Gründungsverein der Bundesliga 1963/64', 'nerd', 'verein',
          L(EN, '1963–64 Bundesliga', 1, 'Team'), L(DE, 'Fußball-Bundesliga 1963/64', 0, 'Verein'))
    frage('zweitliga-meister', 'Nenn einen Verein, der Meister der 2. Bundesliga war', 'nerd', 'verein',
          L(EN, '2. Bundesliga', [1, 2, 3, 6], 'Champions'), L(DE, '2. Fußball-Bundesliga', 1, 'Zweitliga-Meister', alle=True),
          hinweis='inklusive Nord und Süd bis 1981')
    frage('drittliga-meister', 'Nenn einen Verein, der Meister der 3. Liga war', 'nerd', 'verein',
          L(EN, '3. Liga', 1, '3. Liga Champion'), L(DE, '3. Fußball-Liga', 0, 'Drittliga-Meister'), hinweis='seit 2008/09')
    # Meister der Frauen-Bundesliga: en-Liste verlinkt die meisten Meister nicht -> weggelassen (Frauen-Vereine stecken im DFB-Pokal der Frauen).
    frage('ddr-meister', 'Nenn einen Verein, der DDR-Meister war', 'nerd', 'verein',
          L(EN, 'DDR-Oberliga', [0, 1, 2], 'Club'), U(L(DE, 'Liste der deutschen Fußballmeister', 9, 'Meister'), L(DE, 'Liste der deutschen Fußballmeister', 12, 'DDR-Meister')),
          hinweis='inklusive Ostzonenmeister 1949')
    frage('dfb-pokal-frauen', 'Nenn einen Verein, der den DFB-Pokal der Frauen gewonnen hat', 'nerd', 'verein',
          L(EN, 'DFB-Pokal Frauen', 1, 'Club', lambda r: zahl(r, 'Titles') > 0), L(DE, 'DFB-Pokal (Frauen)', 1, 'Verein', lambda r: zahl(r, 'Siege') > 0))
    frage('dfb-pokal-finalorte', 'Nenn ein Stadion, in dem ein DFB-Pokal-Finale gespielt wurde', 'nerd', 'stadion',
          L(EN, 'List of DFB-Pokal finals', 2, 'Venue'), L(DE, 'Liste der DFB-Pokal-Endspiele', 2, 'Austragungsort'))
    frage('em2024-stadien', 'Nenn ein Stadion der EM 2024', 'stammtisch', 'stadion',
          L(EN, 'UEFA Euro 2024', 1, None), L(DE, 'Fußball-Europameisterschaft 2024', 1, 'Stadion'))

    # ---------------- Deutschland: Menschen ----------------
    frage('bl-meistertrainer', 'Nenn einen Meistertrainer der Bundesliga', 'nerd', 'person',
          L(EN, 'List of Bundesliga managers', 2, 'Manager'), L(DE, 'Liste der Meistertrainer der Fußball-Bundesliga', 0, 'Trainer'))
    frage('fussballer-des-jahres', 'Nenn einen Fußballer des Jahres in Deutschland', 'kenner', 'person',
          L(EN, 'Footballer of the Year (Germany)', 0, 'Player'), L(DE, 'Fußballer des Jahres (Deutschland)', 0, 'Spieler'), hinweis='seit 1960')
    frage('fussballerin-des-jahres', 'Nenn eine Fußballerin des Jahres in Deutschland', 'nerd', 'person',
          L(EN, "Women's Footballer of the Year (Germany)", 3, 'Player'), L(DE, 'Fußballerin des Jahres (Deutschland)', 0, 'Name'), hinweis='seit 1996')
    frage('bundestrainer', 'Nenn einen Bundestrainer (oder Reichstrainer)', 'kenner', 'person',
          L(EN, 'Germany national football team manager', 0, 'Name'), L(DE, 'Bundestrainer (DFB)', 0, 'Name'), hinweis='Männer, seit 1926')
    frage('dfb-100-spiele', 'Nenn einen deutschen Nationalspieler mit 100+ Länderspielen', 'kenner', 'person',
          L(EN, 'List of Germany international footballers', 1, 'Player', lambda r: zahl(r, 'Caps') >= 100),
          L(DE, 'Liste der deutschen Fußballnationalspieler', 0, 'Name', lambda r: zahl(r, 'Einsätze') >= 100), hinweis='Männer')
    for id, text, stufe, de, tab, kopf, en, abschn, roh in [
        ('wm1954-kader', 'Nenn einen Spieler aus dem deutschen WM-Kader 1954', 'nerd', 'Fußball-Weltmeisterschaft 1954/Deutschland', 5, 'Nummer / Name', '1954 FIFA World Cup squads', 'West Germany', True),
        ('wm1974-kader', 'Nenn einen Spieler aus dem deutschen WM-Kader 1974', 'kenner', 'Fußball-Weltmeisterschaft 1974/Deutschland', 0, 'Nummer / Name', '1974 FIFA World Cup squads', 'West Germany', True),
        ('wm1990-kader', 'Nenn einen Spieler aus dem deutschen WM-Kader 1990', 'kenner', 'Fußball-Weltmeisterschaft 1990/Deutschland', 2, 'Name', '1990 FIFA World Cup squads', 'West Germany', True),
        ('wm1986-kader', 'Nenn einen Spieler aus dem deutschen WM-Kader 1986', 'nerd', 'Fußball-Weltmeisterschaft 1986/Deutschland', 2, 'Name', '1986 FIFA World Cup squads', 'West Germany', True),
        ('wm2002-kader', 'Nenn einen Spieler aus dem deutschen WM-Kader 2002', 'kenner', 'Fußball-Weltmeisterschaft 2002/Deutschland', 3, 'Nummer / Name', '2002 FIFA World Cup squads', 'Germany', True),
        ('wm2006-kader', 'Nenn einen Spieler aus dem deutschen WM-Kader 2006', 'stammtisch', 'Fußball-Weltmeisterschaft 2006/Deutschland', 0, 'Spieler', '2006 FIFA World Cup squads', 'Germany', True),
        ('wm2010-kader', 'Nenn einen Spieler aus dem deutschen WM-Kader 2010', 'stammtisch', 'Fußball-Weltmeisterschaft 2010/Deutschland', 2, 'Spieler', '2010 FIFA World Cup squads', 'Germany', False),
        ('wm2018-kader', 'Nenn einen Spieler aus dem deutschen WM-Kader 2018', 'kenner', 'Fußball-Weltmeisterschaft 2018/Deutschland', 4, 'Name', '2018 FIFA World Cup squads', 'Germany', True),
        ('em1972-kader', 'Nenn einen Spieler aus dem deutschen EM-Kader 1972', 'nerd', 'Fußball-Europameisterschaft 1972/Deutschland', 3, 'Spieler', 'UEFA Euro 1972 squads', 'West Germany', True),
        ('em1980-kader', 'Nenn einen Spieler aus dem deutschen EM-Kader 1980', 'nerd', 'Fußball-Europameisterschaft 1980/Deutschland', 2, 'Name', 'UEFA Euro 1980 squads', 'West Germany', True),
        ('em1996-kader', 'Nenn einen Spieler aus dem deutschen EM-Kader 1996', 'kenner', 'Fußball-Europameisterschaft 1996/Deutschland', 1, 'Nummer/Name', 'UEFA Euro 1996 squads', 'Germany', False),
        ('em2008-kader', 'Nenn einen Spieler aus dem deutschen EM-Kader 2008', 'kenner', 'Fußball-Europameisterschaft 2008/Deutschland', 2, 'Nummer/Name', 'UEFA Euro 2008 squads', 'Germany', True),
        ('em2024-kader', 'Nenn einen Spieler aus dem deutschen EM-Kader 2024', 'stammtisch', 'Fußball-Europameisterschaft 2024/Deutschland', 2, 'Name', 'UEFA Euro 2024 squads', 'Germany', False),
    ]:
        a, b = kader(de, tab, kopf, en, abschn, roh)
        frage(id, text, stufe, 'person', a, b)
    frage('frauen-weltmeisterinnen', 'Nenn eine deutsche Weltmeisterin von 2003 oder 2007', 'nerd', 'person',
          U(L(EN, "2003 FIFA Women's World Cup squads", 0, 'Player', abschnitt='Germany'), L(EN, "2007 FIFA Women's World Cup squads", 0, 'Player', abschnitt='Germany')),
          U(L(DE, 'Fußball-Weltmeisterschaft der Frauen 2003/Deutschland', 0, 'Name'), L(DE, 'Fußball-Weltmeisterschaft der Frauen 2007/Deutschland', 1, 'Name')))

    # ---------------- Europapokal ----------------
    frage('cl-sieger', 'Nenn einen Sieger von Landesmeister-Pokal oder Champions League', 'kenner', 'verein',
          L(EN, 'List of European Cup and UEFA Champions League finals', 3, 'Club', lambda r: zahl(r, 'Title') > 0),
          L(DE, 'Liste der UEFA-Champions-League-Endspiele', [0, 1], 'Sieger'), hinweis='Europapokal der Landesmeister bis 1992, seitdem Champions League')
    frage('cl-finalstadien', 'Nenn ein Stadion mit Landesmeister- oder Champions-League-Finale', 'nerd', 'stadion',
          L(EN, 'List of European Cup and UEFA Champions League finals', 1, 'Venue'), L(DE, 'Liste der UEFA-Champions-League-Endspiele', [0, 1], 'Stadion'))
    frage('uefa-pokal-sieger', 'Nenn einen Sieger von UEFA-Pokal oder Europa League', 'nerd', 'verein',
          L(EN, 'List of UEFA Cup and Europa League finals', 3, 'Club', lambda r: zahl(r, 'Winners') > 0),
          L(DE, 'UEFA Europa League', 2, 'Klub', lambda r: zahl(r, 'Titel') > 0))
    frage('frauen-cl-sieger', 'Nenn einen Sieger der Frauen-Champions-League', 'nerd', 'verein',
          L(EN, "List of UEFA Women's Cup and Women's Champions League finals", 3, 'Club', lambda r: zahl(r, 'Titles') > 0),
          L(DE, 'UEFA Women’s Champions League', 3, 'Klub', lambda r: zahl(r, 'Titel') > 0), hinweis='inklusive UEFA Women’s Cup bis 2009')
    # Champions-League-Siegertrainer: keine zweite vollständige deutsche Liste gefunden (de-Liste nur „erfolgreichste“) -> weggelassen.

    # ---------------- Ausländische Ligen ----------------
    frage('englische-meister', 'Nenn einen Verein, der Englischer Meister war', 'kenner', 'verein',
          L(EN, 'List of English football champions', 1, 'Club'), L(DE, 'Liste der englischen Fußballmeister', 3, 'Verein'))
    frage('italienische-meister', 'Nenn einen Verein, der Italienischer Meister war', 'kenner', 'verein',
          L(EN, 'List of Italian football champions', 6, 'Club', lambda r: zahl(r, 'Champions') > 0), L(DE, 'Liste der italienischen Fußballmeister', 0, 'Meister'))
    frage('spanische-meister', 'Nenn einen Verein, der Spanischer Meister war', 'kenner', 'verein',
          L(EN, 'List of Spanish football champions', 2, 'Club', lambda r: zahl(r, 'Winners') > 0), L(DE, 'Primera División', 1, 'Spanischer Meister'))
    frage('franzoesische-meister', 'Nenn einen Französischen Meister seit 1932', 'nerd', 'verein',
          L(EN, 'List of French football champions', 2, 'Club', lambda r: zahl(r, 'Winners') > 0),
          L(DE, 'Ligue 1', 5, 'Verein', lambda r: zahl(r, 'Titel') > 0), hinweis='Profiliga seit 1932/33')
    frage('niederlaendische-meister', 'Nenn einen Verein, der Niederländischer Meister war', 'nerd', 'verein',
          L(EN, 'List of Dutch football champions', 3, 'Club'), L(DE, 'Liste der niederländischen Fußballmeister', [0, 1], 'Verein'))
    frage('fa-cup-sieger', 'Nenn einen Verein, der den FA Cup gewonnen hat', 'nerd', 'verein',
          L(EN, 'List of FA Cup finals', 2, 'Club', lambda r: zahl(r, 'Wins') > 0), L(DE, 'FA Cup', 1, 'Klub', lambda r: zahl(r, 'Siege') > 0))
    frage('pichichi', 'Nenn einen Torschützenkönig der spanischen Liga (Pichichi)', 'nerd', 'person',
          L(EN, 'Pichichi Trophy', 0, 'Player', alle=True), L(DE, 'Pichichi-Trophäe', 0, 'Spieler', alle=True))
    frage('capocannoniere', 'Nenn einen Torschützenkönig der Serie A', 'nerd', 'person',
          L(EN, 'Capocannoniere', 0, 'Player', alle=True), L(DE, 'Liste der Torschützenkönige der Serie A', 0, 'Name', alle=True))

    # ---------------- Nationalteams und Turniere ----------------
    frage('weltmeister', 'Nenn ein Land, das Fußball-Weltmeister wurde', 'stammtisch', 'land',
          L(EN, 'FIFA World Cup', 2, 'Team', lambda r: zahl(r, 'Titles') > 0), L(DE, 'Fußball-Weltmeisterschaft', 0, 'Fußball-Weltmeister'), hinweis='Männer')
    frage('europameister', 'Nenn ein Land, das Fußball-Europameister wurde', 'stammtisch', 'land',
          L(EN, 'UEFA European Championship', 2, 'Team', lambda r: zahl(r, 'Title') > 0), L(DE, 'Fußball-Europameisterschaft', 0, 'UEFA-Fußball-Europameister'), hinweis='Männer')
    frage('wm-gastgeber', 'Nenn ein Gastgeberland einer Männer-WM (bis 2034)', 'stammtisch', 'land',
          L(EN, 'List of FIFA World Cup hosts', 0, 'Host nation', alle=True), L(DE, 'Fußball-Weltmeisterschaft', 1, 'Ausrichter', alle=True), hinweis='inklusive der vergebenen Turniere 2026, 2030 und 2034')
    frage('afrika-cup', 'Nenn ein Land, das den Afrika-Cup gewonnen hat', 'kenner', 'land',
          L(EN, 'Africa Cup of Nations', 2, 'Team', lambda r: zahl(r, 'Winners') > 0), L(DE, 'Afrika-Cup', 2, 'Land', lambda r: zahl(r, 'Titel') > 0, alle=True))
    frage('copa-america', 'Nenn ein Land, das die Copa América gewonnen hat', 'kenner', 'land',
          L(EN, 'Copa América', 5, 'Team', lambda r: zahl(r, 'Title') > 0), L(DE, 'Copa América', 2, 'Land', lambda r: zahl(r, 'Titel') > 0))
    frage('frauen-weltmeister', 'Nenn ein Land, das Frauen-Weltmeister wurde', 'kenner', 'land',
          L(EN, "FIFA Women's World Cup", 3, 'Team', lambda r: zahl(r, 'Title') > 0), L(DE, 'Fußball-Weltmeisterschaft der Frauen', 2, 'Land', lambda r: zahl(r, 'Titel') > 0))
    frage('frauen-europameister', 'Nenn ein Land, das Frauen-Europameister wurde', 'kenner', 'land',
          L(EN, "UEFA Women's Championship", 1, 'Nation', lambda r: zahl(r, 'Gold') > 0), L(DE, 'Fußball-Europameisterschaft der Frauen', 0, 'UEFA-Fußball-Europameister'))
    frage('wm-torschuetzenkoenige', 'Nenn einen Torschützenkönig einer Männer-WM', 'nerd', 'person',
          L(EN, 'FIFA World Cup top goalscorers', 6, 'Player', alle=True),
          L(DE, 'Liste der Torschützenkönige der Fußball-Weltmeisterschaften der Männer', 0, 'Endrunde', alle=True), hinweis='Endrunden, auch geteilte Titel')
    frage('em-torschuetzenkoenige', 'Nenn einen Torschützenkönig einer Männer-EM', 'nerd', 'person',
          L(EN, 'UEFA European Championship top goalscorers', 6, 'Player', alle=True),
          L(DE, 'Liste der Torschützenkönige der Fußball-Europameisterschaften der Männer', 0, 'Endrunde', alle=True), hinweis='Endrunden, auch geteilte Titel')
    frage('wm-siegertrainer', 'Nenn einen Trainer, der eine Männer-WM gewonnen hat', 'kenner', 'person',
          L(EN, 'List of FIFA World Cup winning managers', 0, 'Winning manager'), L(DE, 'Liste der Fußball-Weltmeistertrainer', 0, 'Name'))
    frage('weltfussballer', 'Nenn einen FIFA-Weltfußballer des Jahres (1991–2009)', 'kenner', 'person',
          L(EN, 'FIFA World Player of the Year', 0, 'Player', lambda r: r.get('Rank', ('',))[0].strip().lower().startswith(('1', 'w', 'f'))),
          L(DE, 'FIFA-Weltfußballer des Jahres', 1, 'Spieler'))
    frage('ballon-dor-feminin', 'Nenn eine Gewinnerin des Ballon d’Or Féminin', 'nerd', 'person',
          L(EN, "Ballon d'Or Féminin", 1, 'Player', lambda r: zahl(r, 'Winner') > 0), L(DE, 'Ballon d’Or féminin', 1, 'Name'), hinweis='seit 2018')

    # ---------------- International (2026-12-18: mehr Vielfalt, Wunsch des Auftraggebers) ----------------
    R1 = lambda r: r.get('Rank', ('',))[0].strip().lower().startswith(('1', 'w', 'f'))  # Platz 1 / Winner / First
    frage('libertadores-sieger', 'Nenn einen Verein, der die Copa Libertadores gewonnen hat', 'kenner', 'verein',
          L(EN, 'List of Copa Libertadores finals', 2, 'Club', lambda r: zahl(r, 'Titles') > 0), L(DE, 'Copa Libertadores', 1, 'Verein'))
    frage('sudamericana-sieger', 'Nenn einen Verein, der die Copa Sudamericana gewonnen hat', 'nerd', 'verein',
          L(EN, 'Copa Sudamericana', 2, 'Club', lambda r: zahl(r, 'Titles') > 0), L(DE, 'Copa Sudamericana', 1, 'Klub'), hinweis='seit 2002')
    frage('pokalsieger-cup', 'Nenn einen Sieger des Europapokals der Pokalsieger', 'nerd', 'verein',
          L(EN, "List of UEFA Cup Winners' Cup finals", 2, 'Club', lambda r: zahl(r, 'Titles') > 0),
          L(DE, 'Europapokal der Pokalsieger (Fußball)', 1, 'Verein'), hinweis='1960/61 bis 1998/99')
    frage('super-cup-sieger', 'Nenn einen Verein, der den UEFA Super Cup gewonnen hat', 'nerd', 'verein',
          L(EN, 'UEFA Super Cup', 1, 'Club', lambda r: zahl(r, 'Winners') > 0), L(DE, 'UEFA Super Cup', 1, 'Verein'))
    frage('klub-wm-sieger', 'Nenn einen Sieger der FIFA-Klub-WM', 'kenner', 'verein',
          L(EN, 'FIFA Club World Cup', 1, 'Club', lambda r: zahl(r, 'Titles') > 0), L(DE, 'FIFA-Klub-Weltmeisterschaft', 1, 'Klub'),
          hinweis='seit 2000, ohne den alten Weltpokal')
    frage('pl-vereine', 'Nenn einen Verein, der schon mal in der Premier League gespielt hat', 'kenner', 'verein',
          L(EN, 'All-time Premier League table', 8, 'Club'), L(DE, 'Ewige Tabelle der Premier League', 0, 'Verein'), hinweis='seit 1992/93')
    frage('copa-del-rey-sieger', 'Nenn einen Verein, der die Copa del Rey gewonnen hat', 'nerd', 'verein',
          L(EN, 'List of Copa del Rey finals', 1, 'Club', lambda r: zahl(r, 'Wins') > 0), L(DE, 'Copa del Rey', 1, 'Verein', lambda r: zahl(r, 'Siege') > 0))
    frage('coppa-italia-sieger', 'Nenn einen Verein, der die Coppa Italia gewonnen hat', 'nerd', 'verein',
          L(EN, 'List of Coppa Italia finals', 2, 'Club', lambda r: zahl(r, 'Winners') > 0), L(DE, 'Coppa Italia', 2, 'Verein', lambda r: zahl(r, 'Titel') > 0))
    frage('coupe-de-france-sieger', 'Nenn einen Verein, der die Coupe de France gewonnen hat', 'nerd', 'verein',
          L(EN, 'List of Coupe de France finals', 1, 'Club', lambda r: zahl(r, 'Winners') > 0),
          L(DE, 'Französischer Fußballpokal', 3, 'Verein', lambda r: zahl(r, 'Sieger') > 0))
    frage('knvb-pokal-sieger', 'Nenn einen Verein, der den niederländischen Pokal (KNVB-Beker) gewonnen hat', 'nerd', 'verein',
          L(EN, 'KNVB Cup', 1, 'Club', lambda r: zahl(r, 'Titles') > 0), L(DE, 'KNVB-Pokal', 2, 'Verein'))
    frage('schottischer-pokal', 'Nenn einen Verein, der den schottischen Pokal gewonnen hat', 'nerd', 'verein',
          L(EN, 'List of Scottish Cup finals', 2, 'Club', lambda r: zahl(r, 'Wins') > 0), L(DE, 'Scottish FA Cup', 1, 'Verein'))
    frage('schottische-meister', 'Nenn einen Verein, der Schottischer Meister war', 'nerd', 'verein',
          L(EN, 'List of Scottish football champions', 8, 'Club', lambda r: zahl(r, 'Champions') > 0), L(DE, 'Liste der schottischen Fußballmeister', 0, 'Verein'))
    frage('belgische-meister', 'Nenn einen Verein, der Belgischer Meister war', 'nerd', 'verein',
          L(EN, 'List of Belgian football champions', 1, 'Club'), L(DE, 'Belgische Fußballmeisterschaft', 1, 'Verein'))
    frage('oesterreichische-meister', 'Nenn einen Verein, der Österreichischer Meister war', 'nerd', 'verein',
          L(EN, 'List of Austrian football champions', 2, 'Club', lambda r: zahl(r, 'Winners') > 0),
          L(DE, 'Österreichische Fußballmeisterschaft', 7, 'Verein', lambda r: zahl(r, 'Gesamt') > 0))
    frage('tuerkische-meister', 'Nenn einen Verein, der Türkischer Meister war', 'nerd', 'verein',
          L(EN, 'List of Turkish football champions', [4, 5], 'Club', lambda r: zahl(r, 'Winners') > 0), L(DE, 'Liste der türkischen Fußballmeister', 5, 'Verein'),
          hinweis='inklusive der Landesmeisterschaften vor der Süper Lig')
    frage('brasilianische-meister', 'Nenn einen Verein, der Brasilianischer Meister war', 'nerd', 'verein',
          L(EN, 'List of Brazilian football champions', 1, 'Club', lambda r: zahl(r, 'Titles') > 0), L(DE, 'Liste der brasilianischen Fußballmeister', 4, 'Verein'),
          hinweis='Männer, seit 1959 (Taça Brasil, Robertão, Série A)')
    frage('argentinische-meister', 'Nenn einen Verein, der Argentinischer Meister war', 'nerd', 'verein',
          L(EN, 'List of Argentine football champions', 1, 'Club'), L(DE, 'Liste der argentinischen Fußballmeister', [8, 15], 'Verein'))
    # Ballon d’Or (Männer) steht schon in baue_fragen.py (Etappe 2).
    frage('goldener-schuh', 'Nenn einen Gewinner des Goldenen Schuhs (bester Torjäger Europas)', 'kenner', 'person',
          L(EN, 'European Golden Shoe', 1, 'Player', alle=True), L(DE, 'Goldener Schuh (UEFA)', [0, 1], 'Name', alle=True), hinweis='seit 1968, ohne 1992–1996')
    frage('cl-30-tore', 'Nenn einen Spieler mit mindestens 30 Toren in der Champions League', 'kenner', 'person',
          L(EN, 'List of UEFA Champions League top scorers', 0, 'Player', lambda r: zahl(r, 'Goals') >= 30),
          L(DE, 'UEFA Champions League', 7, 'Spieler', lambda r: zahl(r, 'Tore') >= 30))
    frage('afrikas-fussballer', 'Nenn einen Afrikanischen Fußballer des Jahres', 'nerd', 'person',
          L(EN, 'African Footballer of the Year', [0, 1, 2], 'Player', R1), L(DE, 'Afrikas Fußballer des Jahres', [0, 1], 'Spieler'), hinweis='seit 1970')
    frage('suedamerikas-fussballer', 'Nenn einen Südamerikanischen Fußballer des Jahres', 'nerd', 'person',
          U(L(EN, 'South American Footballer of the Year', 4, 'Player', lambda r: zahl(r, '1st') > 0),
            L(EN, 'South American Footballer of the Year', 8, 'Player', lambda r: zahl(r, '1st') > 0)),
          L(DE, 'Südamerikas Fußballer des Jahres', 0, 'Spieler'), hinweis='seit 1971')
    frage('em-gastgeber', 'Nenn ein Gastgeberland einer Männer-EM (bis 2032)', 'kenner', 'land',
          L(EN, 'UEFA European Championship', 1, 'Hosts', alle=True), L(DE, 'Fußball-Europameisterschaft', 2, 'Gastgeber', alle=True),
          hinweis='inklusive der vergebenen Turniere 2028 und 2032')
    for id, text, stufe, de, tab, kopf, en, abschn in [
        ('wm2018-frankreich', 'Nenn einen Spieler aus dem französischen WM-Kader 2018', 'kenner', 'Fußball-Weltmeisterschaft 2018/Frankreich', 0, 'Name', '2018 FIFA World Cup squads', 'France'),
        ('wm2022-argentinien', 'Nenn einen Spieler aus dem argentinischen WM-Kader 2022', 'kenner', 'Fußball-Weltmeisterschaft 2022/Argentinien', 3, 'Name', '2022 FIFA World Cup squads', 'Argentina'),
        ('em2016-portugal', 'Nenn einen Spieler aus dem portugiesischen EM-Kader 2016', 'nerd', 'Fußball-Europameisterschaft 2016/Portugal', 3, 'Name', 'UEFA Euro 2016 squads', 'Portugal'),
    ]:
        a, b = kader(de, tab, kopf, en, abschn, False)
        frage(id, text, stufe, 'person', a, b)

    # ---------------- Vereine selbst, Torjäger, Nationalspieler (2026-12-18: „viel mehr Fragen, auch über Clubs, auch schwieriger“) ----------------
    H = lambda k: (lambda r: anz(r, k) >= 100)
    for id, verein, de, dt, dk, df, en, et, ek, ef in [
        ('spieler-bayern', 'den FC Bayern', 'Liste der Fußballspieler des FC Bayern München', 0, 'Spieler', None, 'List of FC Bayern Munich players', 0, 'Player', 'League apps'),
        ('spieler-bvb', 'Borussia Dortmund', 'Liste der Fußballspieler von Borussia Dortmund', 0, 'Spieler', 'Ligaspiele', 'List of Borussia Dortmund players', 0, 'Player', 'Appearances'),
        ('spieler-hsv', 'den Hamburger SV', 'Liste der Fußballspieler des Hamburger SV', 0, 'Spieler', 'Spiele', 'List of Hamburger SV players', 0, 'Player', 'Appearances'),
        ('spieler-werder', 'Werder Bremen', 'Liste der Fußballspieler des SV Werder Bremen', 0, 'Spieler', 'Ligaspiele', 'List of SV Werder Bremen players', 0, 'Name', 'Apps'),
        ('spieler-gladbach', 'Borussia Mönchengladbach', 'Liste von Fußballspielern von Borussia Mönchengladbach', 0, 'Name', 'Anzahl', 'List of Borussia Mönchengladbach players', 0, 'Player', 'Appearances'),
        ('spieler-eintracht', 'Eintracht Frankfurt', 'Liste der Fußballspieler von Eintracht Frankfurt', 0, 'Spieler', 'Liga', 'List of Eintracht Frankfurt players', 0, 'Name', 'Competitive appearances'),
        ('spieler-real', 'Real Madrid', 'Liste von Spielern von Real Madrid', 0, 'Name', 'Einsätze', 'List of Real Madrid CF players', 2, 'Player', 'M'),
        ('spieler-barca', 'den FC Barcelona', 'Liste der Spieler des FC Barcelona', [0, 1], 'Name', 'Spiele', 'List of FC Barcelona players', 1, 'Name', None),
        ('spieler-manutd', 'Manchester United', 'Liste der Spieler von Manchester United', 1, 'Spieler', 'Liga', 'List of Manchester United F.C. players (100+ appearances)', 1, 'Name', None),
        ('spieler-liverpool', 'den FC Liverpool', 'Liste der Spieler des FC Liverpool', 1, 'Spieler', 'Ligaspiele', 'List of Liverpool F.C. players', 1, 'Player', None),
        ('spieler-arsenal', 'den FC Arsenal', 'Liste von Spielern des FC Arsenal', 0, 'Spieler', 'Spiele', 'List of Arsenal F.C. players', 1, 'Player', None),
        ('spieler-vfb', 'den VfB Stuttgart', 'Liste der Spieler des VfB Stuttgart', 1, 'Spieler', 'LS', 'List of VfB Stuttgart players', 1, 'Player', 'Appearances'),
        ('spieler-arminia', 'Arminia Bielefeld', 'Liste der Fußballspieler von Arminia Bielefeld', 0, 'Spieler', 'Spiele', 'List of Arminia Bielefeld players', 0, 'Name', 'Games'),
        ('spieler-inter', 'Inter Mailand', 'Liste der Spieler von Inter Mailand', 0, 'Spieler', 'Liga', 'List of Inter Milan players', 1, 'Player', 'Appearances'),
        ('spieler-benfica', 'Benfica Lissabon', 'Liste von Spielern von Benfica Lissabon', 0, 'Spieler', None, 'List of S.L. Benfica players', 1, 'Player', 'Apps'),
        ('spieler-leeds', 'Leeds United', 'Liste der Spieler von Leeds United', 1, 'Spieler', 'LS', 'List of Leeds United F.C. players', 0, 'Name', 'Appearances'),
        ('spieler-villa', 'Aston Villa', 'Liste der Spieler von Aston Villa', 1, 'Spieler', 'LS', 'List of Aston Villa F.C. players', 0, 'Name', 'Appearances'),
        ('spieler-leicester', 'Leicester City', 'Liste der Spieler von Leicester City', 1, 'Spieler', 'LS', 'List of Leicester City F.C. players', 0, 'Name', None),
    ]:
        frage(id, f'Nenn einen Spieler mit mindestens 100 Spielen für {verein}', 'kenner', 'person',
              L(EN, en, et, ek, H(ef) if ef else None), L(DE, de, dt, dk, H(df) if df else None),
              hinweis='nach den Spielerlisten der Vereine (Liga- bzw. Pflichtspiele); wer in einer Liste fehlt, kann per VAR gelten')
    for id, land, de, dt, dk, dz, en, et, ek, ez, mind in [
        ('nati-england', 'englischen', 'Liste der englischen Fußballnationalspieler', 0, 'Name', 'Spiele', 'List of England international footballers', 1, 'Player', 'Caps', 50),
        ('nati-frankreich', 'französischen', 'Liste der französischen Fußballnationalspieler', range(0, 26), 'Name', 'Spiele', 'List of France international footballers', 1, 'Name', 'Caps', 50),
        ('nati-italien', 'italienischen', 'Liste der italienischen Fußballnationalspieler', 0, 'Name', 'Spiele', 'List of Italy international footballers', 1, 'Player', 'Caps', 50),
        ('nati-niederlande', 'niederländischen', 'Liste der niederländischen Fußballnationalspieler', 0, 'Name', 'Spiele', 'List of Netherlands international footballers', range(0, 13), 'name', 'number of caps', 50),
        ('nati-oesterreich', 'österreichischen', 'Liste der österreichischen Fußballnationalspieler', 0, 'Name', 'Spiele', 'List of Austria international footballers', 1, 'Name', 'Caps', 50),
        ('nati-schweiz', 'Schweizer', 'Liste der Schweizer Fussballnationalspieler', 0, 'Name', 'Spiele', 'List of Switzerland international footballers', 0, 'Player', 'Caps', 50),
        ('nati-schottland', 'schottischen', 'Liste der schottischen Fußballnationalspieler', 0, 'Name', 'Einsätze', 'List of Scotland international footballers', 1, 'Player', 'Caps', 40),
    ]:
        frage(id, f'Nenn einen {land} Nationalspieler mit {mind}+ Länderspielen', 'nerd', 'person',
              L(EN, en, et, ek, (lambda z, m: lambda r: anz(r, z) >= m)(ez, mind)), L(DE, de, dt, dk, (lambda z, m: lambda r: anz(r, z) >= m)(dz, mind)), hinweis='Männer')
    frage('dfb-spielerinnen-50', 'Nenn eine deutsche Nationalspielerin mit 50+ Länderspielen', 'nerd', 'person',
          L(EN, "List of Germany women's international footballers", 1, 'Player', lambda r: anz(r, 'Caps') >= 50),
          L(DE, 'Liste der deutschen Fußballnationalspielerinnen', 0, 'Name', lambda r: anz(r, 'Einsätze') >= 50))
    frage('100-laenderspiele', 'Nenn einen Spieler mit 100+ Länderspielen (egal welches Land)', 'kenner', 'person',
          L(EN, "List of men's footballers with 100 or more international caps", 1, 'Player'),
          L(DE, 'Liste der Fußballspieler mit mindestens 100 Länderspielen', 0, 'Spieler'), hinweis='Männer')
    frage('50-laenderspieltore', 'Nenn einen Spieler mit 50+ Länderspieltoren', 'kenner', 'person',
          L(EN, "List of men's footballers with 50 or more international goals", 1, 'Player'),
          L(DE, 'Liste der Fußballspieler mit mindestens 50 Länderspieltoren', 0, 'Spieler'), hinweis='Männer')
    # Torschützenkönige der Bundesliga stehen schon in baue_fragen.py (Etappe 2).
    frage('cl-torschuetzenkoenige', 'Nenn einen Torschützenkönig von Landesmeister-Pokal oder Champions League', 'nerd', 'person',
          L(EN, 'List of UEFA Champions League top scorers', 1, 'Player', alle=True), L(DE, 'Liste der Torschützenkönige der UEFA Champions League', [0, 1], 'Spieler', alle=True),
          hinweis='je Saison, auch geteilte Titel')
    frage('el-torschuetzenkoenige', 'Nenn einen Torschützenkönig von UEFA-Pokal oder Europa League', 'nerd', 'person',
          L(EN, 'List of UEFA Cup and Europa League top scorers', [3, 4, 5], 'Player', alle=True), L(DE, 'Liste der Torschützenkönige der UEFA Europa League', [0, 1], 'Spieler', alle=True),
          hinweis='je Saison, auch geteilte Titel')
    frage('ligue1-torschuetzenkoenige', 'Nenn einen Torschützenkönig der französischen Liga', 'nerd', 'person',
          L(EN, 'List of Ligue 1 top scorers', 1, 'Player', alle=True), L(DE, 'Liste der Torschützenkönige der Ligue 1', 0, 'Bester', alle=True), hinweis='seit 1932/33')

    # ---------------- Runde 4 (2026-12-18: „Wir brauchen mehr Fragen“): WM 2026, laufende Saison, Pokale, Kader ----------------
    frage('wm2026-teilnehmer', 'Nenn ein Land, das bei der WM 2026 dabei war', 'stammtisch', 'land',
          L(EN, '2026 FIFA World Cup', 20, 'Team'), L(DE, 'Fußball-Weltmeisterschaft 2026', range(5, 28, 2), 'Land', slash=True), hinweis='48 Teams')
    frage('wm2026-stadien', 'Nenn ein Stadion der WM 2026', 'kenner', 'stadion',
          L(EN, '2026 FIFA World Cup', 3, 'Stadium'), L(DE, 'Fußball-Weltmeisterschaft 2026', 1, 'Stadion'), hinweis='Kanada, Mexiko, USA')
    frage('em2024-teilnehmer', 'Nenn ein Land, das bei der EM 2024 dabei war', 'stammtisch', 'land',
          L(EN, 'UEFA Euro 2024', 3, 'Team'), L(DE, 'Fußball-Europameisterschaft 2024', 2, 'Nation', slash=True))
    frage('bl-2627-vereine', 'Nenn einen Verein der Bundesliga-Saison 2026/27', 'stammtisch', 'verein',
          L(EN, '2026–27 Bundesliga', 1, 'Team'), L(DE, 'Fußball-Bundesliga 2026/27', 0, 'Verein'))
    frage('zweite-liga-2627-vereine', 'Nenn einen Verein der 2. Bundesliga 2026/27', 'kenner', 'verein',
          L(EN, '2026–27 2. Bundesliga', 1, 'Team'), L(DE, '2. Fußball-Bundesliga 2026/27', 0, 'Verein'))
    frage('dritte-liga-2627-vereine', 'Nenn einen Verein der 3. Liga 2026/27', 'nerd', 'verein',
          L(EN, '2026–27 3. Liga', 1, 'Team'), L(DE, '3. Fußball-Liga 2026/27', 0, 'Verein'))
    frage('pl-2627-vereine', 'Nenn einen Verein der Premier-League-Saison 2026/27', 'stammtisch', 'verein',
          L(EN, '2026–27 Premier League', 0, 'Team'), L(DE, 'Premier League 2026/27', 1, 'Verein'))
    frage('laliga-2627-vereine', 'Nenn einen Verein der LaLiga-Saison 2026/27', 'kenner', 'verein',
          L(EN, '2026–27 La Liga', 1, 'Team'), L(DE, 'Primera División 2026/27', 1, 'Verein'))
    frage('seriea-2627-vereine', 'Nenn einen Verein der Serie-A-Saison 2026/27', 'kenner', 'verein',
          L(EN, '2026–27 Serie A', 1, 'Team'), L(DE, 'Serie A 2026/27', 1, 'Verein'))
    frage('ligue1-2627-vereine', 'Nenn einen Verein der Ligue-1-Saison 2026/27', 'kenner', 'verein',
          L(EN, '2026–27 Ligue 1', 1, 'Club'), L(DE, 'Ligue 1 2026/27', 0, 'Verein'))
    # Runde 5 (2026-12-18: „heute 200 Fragen“)
    frage('portugal-2627-vereine', 'Nenn einen Verein der portugiesischen Liga 2026/27', 'kenner', 'verein',
          L(EN, '2026–27 Primeira Liga', 1, 'Team'), L(DE, 'Primeira Liga 2026/27', 1, 'Verein'))
    frage('eredivisie-2627-vereine', 'Nenn einen Verein der Eredivisie 2026/27', 'kenner', 'verein',
          L(EN, '2026–27 Eredivisie', 1, 'Club'), L(DE, 'Eredivisie 2026/27', 1, 'Verein'))
    frage('sueperlig-2627-vereine', 'Nenn einen Verein der türkischen Süper Lig 2026/27', 'nerd', 'verein',
          L(EN, '2026–27 Süper Lig', 0, 'Team'), L(DE, 'Süper Lig 2026/27', 0, 'Verein'))
    frage('schottland-2627-vereine', 'Nenn einen Verein der schottischen Premiership 2026/27', 'nerd', 'verein',
          L(EN, '2026–27 Scottish Premiership', 0, 'Team'), L(DE, 'Scottish Premiership 2026/27', 0, 'Verein'))
    frage('cl-2627-ligaphase', 'Nenn einen Verein aus der Ligaphase der Champions League 2026/27', 'kenner', 'verein',
          L(EN, '2026–27 UEFA Champions League league phase', 6, 'Team'), L(DE, 'UEFA Champions League 2026/27', 9, 'Verein'), hinweis='36 Vereine')
    frage('wm-finalisten', 'Nenn ein Land, das mal in einem WM-Finale stand', 'kenner', 'land',
          L(EN, 'List of FIFA World Cup finals', 2, 'Team'), L(DE, 'Liste der FIFA-Weltmeisterschafts-Endspiele der Männer', 2, 'Team'), hinweis='Männer, bis 2026')
    frage('wm-finalstadien', 'Nenn ein Stadion, in dem ein WM-Finale gespielt wurde', 'nerd', 'stadion',
          L(EN, 'List of FIFA World Cup finals', 1, 'Venue'), L(DE, 'Liste der FIFA-Weltmeisterschafts-Endspiele der Männer', 1, 'Stadion'), hinweis='Männer, bis 2026')
    frage('supercup-sieger', 'Nenn einen Verein, der den deutschen Supercup gewonnen hat', 'kenner', 'verein',
          L(EN, 'DFL-Supercup', 1, 'Team', lambda r: zahl(r, 'Winners') > 0), L(DE, 'Franz-Beckenbauer-Supercup', 1, 'Verein', lambda r: zahl(r, 'Siege') > 0),
          hinweis='seit 1987 (DFB-/DFL-Supercup, heute Franz-Beckenbauer-Supercup)')
    frage('league-cup-sieger', 'Nenn einen Verein, der den englischen Ligapokal gewonnen hat', 'nerd', 'verein',
          L(EN, 'List of EFL Cup finals', 2, 'Club', lambda r: zahl(r, 'Winners') > 0), L(DE, 'EFL Cup', 1, 'Verein'), hinweis='EFL Cup, seit 1961')
    frage('taca-sieger', 'Nenn einen Verein, der den portugiesischen Pokal gewonnen hat', 'nerd', 'verein',
          L(EN, 'Taça de Portugal', 3, 'Club', lambda r: zahl(r, 'Winners') > 0), L(DE, 'Taça de Portugal', 1, 'Verein'), hinweis='Taça de Portugal, seit 1938/39')
    frage('nati-kroatien', 'Nenn einen kroatischen Nationalspieler mit 50+ Länderspielen', 'nerd', 'person',
          L(EN, 'List of Croatia international footballers', 1, 'Name', lambda r: anz(r, 'Caps') >= 50),
          L(DE, 'Liste der kroatischen Fußballnationalspieler', 0, 'Spieler', lambda r: anz(r, 'Einsätze') >= 50), hinweis='Männer, seit 1990')
    for id, verein, de, dt, dk, df, en, et, ek, ef in [
        # Lautern weggelassen: die de-Liste verlinkt fast keine Spieler (nur 1 gemeinsamer).
        ('spieler-fcn', 'den 1. FC Nürnberg', 'Liste der Spieler des 1. FC Nürnberg', 0, 'Spieler', 'Ligaspiele', 'List of 1. FC Nürnberg players', 0, 'Name', 'Appearances'),
    ]:
        frage(id, f'Nenn einen Spieler mit mindestens 100 Spielen für {verein}', 'kenner', 'person',
              L(EN, en, et, ek, H(ef)), L(DE, de, dt, dk, H(df)),
              hinweis='nach den Spielerlisten der Vereine (Liga- bzw. Pflichtspiele); wer in einer Liste fehlt, kann per VAR gelten')
    for id, text, stufe, de, tab, kopf, en, abschn in [
        ('wm2026-spanien', 'Nenn einen Spieler aus dem spanischen Weltmeister-Kader 2026', 'kenner', 'Fußball-Weltmeisterschaft 2026/Spanien', 3, 'Spieler', '2026 FIFA World Cup squads', 'Spain'),
        ('wm2026-deutschland', 'Nenn einen Spieler aus dem deutschen WM-Kader 2026', 'stammtisch', 'Fußball-Weltmeisterschaft 2026/Deutschland', 3, 'Name', '2026 FIFA World Cup squads', 'Germany'),
        ('wm2026-argentinien', 'Nenn einen Spieler aus dem argentinischen WM-Kader 2026', 'kenner', 'Fußball-Weltmeisterschaft 2026/Argentinien', 3, 'Name', '2026 FIFA World Cup squads', 'Argentina'),
        ('wm2026-frankreich', 'Nenn einen Spieler aus dem französischen WM-Kader 2026', 'kenner', 'Fußball-Weltmeisterschaft 2026/Frankreich', 3, 'Name', '2026 FIFA World Cup squads', 'France'),
        ('wm2026-england', 'Nenn einen Spieler aus dem englischen WM-Kader 2026', 'kenner', 'Fußball-Weltmeisterschaft 2026/England', 3, 'Spieler', '2026 FIFA World Cup squads', 'England'),
        ('wm2026-brasilien', 'Nenn einen Spieler aus dem brasilianischen WM-Kader 2026', 'kenner', 'Fußball-Weltmeisterschaft 2026/Brasilien', 3, 'Name', '2026 FIFA World Cup squads', 'Brazil'),
        ('wm2026-portugal', 'Nenn einen Spieler aus dem portugiesischen WM-Kader 2026', 'kenner', 'Fußball-Weltmeisterschaft 2026/Portugal', 3, 'Name', '2026 FIFA World Cup squads', 'Portugal'),
        ('em2012-spanien', 'Nenn einen Spieler aus dem spanischen Europameister-Kader 2012', 'nerd', 'Fußball-Europameisterschaft 2012/Spanien', 2, 'Name', 'UEFA Euro 2012 squads', 'Spain'),
        ('em2024-spanien', 'Nenn einen Spieler aus dem spanischen Europameister-Kader 2024', 'kenner', 'Fußball-Europameisterschaft 2024/Spanien', 2, 'Name', 'UEFA Euro 2024 squads', 'Spain'),
        # Runde 5 (2026-12-18: „heute 200 Fragen“)
        ('wm2022-frankreich', 'Nenn einen Spieler aus dem französischen WM-Kader 2022', 'kenner', 'Fußball-Weltmeisterschaft 2022/Frankreich', 0, 'Name', '2022 FIFA World Cup squads', 'France'),
        ('wm2022-marokko', 'Nenn einen Spieler aus dem marokkanischen WM-Kader 2022 (Halbfinale)', 'nerd', 'Fußball-Weltmeisterschaft 2022/Marokko', 4, 'Spieler', '2022 FIFA World Cup squads', 'Morocco'),
        ('wm2018-kroatien', 'Nenn einen Spieler aus dem kroatischen WM-Kader 2018', 'kenner', 'Fußball-Weltmeisterschaft 2018/Kroatien', 4, 'Name', '2018 FIFA World Cup squads', 'Croatia'),
        ('wm2018-belgien', 'Nenn einen Spieler aus dem belgischen WM-Kader 2018', 'kenner', 'Fußball-Weltmeisterschaft 2018/Belgien', 3, 'Name', '2018 FIFA World Cup squads', 'Belgium'),
        ('wm2014-argentinien', 'Nenn einen Spieler aus dem argentinischen WM-Kader 2014', 'kenner', 'Fußball-Weltmeisterschaft 2014/Argentinien', 2, 'Spieler', '2014 FIFA World Cup squads', 'Argentina'),
        ('wm2014-niederlande', 'Nenn einen Spieler aus dem niederländischen WM-Kader 2014', 'kenner', 'Fußball-Weltmeisterschaft 2014/Niederlande', 2, 'Name', '2014 FIFA World Cup squads', 'Netherlands'),
        ('wm2014-brasilien', 'Nenn einen Spieler aus dem brasilianischen WM-Kader 2014', 'kenner', 'Fußball-Weltmeisterschaft 2014/Brasilien', 0, 'Spieler', '2014 FIFA World Cup squads', 'Brazil'),
        ('em2021-italien', 'Nenn einen Spieler aus dem italienischen Europameister-Kader 2021', 'kenner', 'Fußball-Europameisterschaft 2021/Italien', 2, 'Name', 'UEFA Euro 2020 squads', 'Italy'),
        ('em2021-england', 'Nenn einen Spieler aus dem englischen EM-Kader 2021', 'kenner', 'Fußball-Europameisterschaft 2021/England', 2, 'Name', 'UEFA Euro 2020 squads', 'England'),
        ('em2024-england', 'Nenn einen Spieler aus dem englischen EM-Kader 2024', 'kenner', 'Fußball-Europameisterschaft 2024/England', 2, 'Name', 'UEFA Euro 2024 squads', 'England'),
        ('wm2026-niederlande', 'Nenn einen Spieler aus dem niederländischen WM-Kader 2026', 'kenner', 'Fußball-Weltmeisterschaft 2026/Niederlande', 3, 'Spieler', '2026 FIFA World Cup squads', 'Netherlands'),
        ('wm2026-kroatien', 'Nenn einen Spieler aus dem kroatischen WM-Kader 2026', 'kenner', 'Fußball-Weltmeisterschaft 2026/Kroatien', 3, 'Name', '2026 FIFA World Cup squads', 'Croatia'),
        ('wm2026-marokko', 'Nenn einen Spieler aus dem marokkanischen WM-Kader 2026', 'nerd', 'Fußball-Weltmeisterschaft 2026/Marokko', 2, 'Spieler', '2026 FIFA World Cup squads', 'Morocco'),
        ('wm2026-usa', 'Nenn einen Spieler aus dem US-amerikanischen WM-Kader 2026', 'nerd', 'Fußball-Weltmeisterschaft 2026/Vereinigte Staaten', 1, 'Spieler', '2026 FIFA World Cup squads', 'United States'),
        ('wm2026-belgien', 'Nenn einen Spieler aus dem belgischen WM-Kader 2026', 'kenner', 'Fußball-Weltmeisterschaft 2026/Belgien', 3, 'Spieler', '2026 FIFA World Cup squads', 'Belgium'),
        ('wm2026-japan', 'Nenn einen Spieler aus dem japanischen WM-Kader 2026', 'nerd', 'Fußball-Weltmeisterschaft 2026/Japan', 5, 'Name', '2026 FIFA World Cup squads', 'Japan'),
        ('wm2026-mexiko', 'Nenn einen Spieler aus dem mexikanischen WM-Kader 2026', 'nerd', 'Fußball-Weltmeisterschaft 2026/Mexiko', 1, 'Spieler', '2026 FIFA World Cup squads', 'Mexico'),
        ('wm2026-oesterreich', 'Nenn einen Spieler aus dem österreichischen WM-Kader 2026', 'kenner', 'Fußball-Weltmeisterschaft 2026/Österreich', 3, 'Name', '2026 FIFA World Cup squads', 'Austria'),
        ('em1988-deutschland', 'Nenn einen Spieler aus dem deutschen EM-Kader 1988 (Heim-EM)', 'nerd', 'Fußball-Europameisterschaft 1988/Deutschland', 0, 'Name', 'UEFA Euro 1988 squads', 'West Germany'),
        ('em2000-deutschland', 'Nenn einen Spieler aus dem deutschen EM-Kader 2000', 'nerd', 'Fußball-Europameisterschaft 2000/Deutschland', 1, 'Nummer / Name', 'UEFA Euro 2000 squads', 'Germany'),
        ('em2012-deutschland', 'Nenn einen Spieler aus dem deutschen EM-Kader 2012', 'kenner', 'Fußball-Europameisterschaft 2012/Deutschland', 6, 'Name', 'UEFA Euro 2012 squads', 'Germany'),
        ('em2016-deutschland', 'Nenn einen Spieler aus dem deutschen EM-Kader 2016', 'kenner', 'Fußball-Europameisterschaft 2016/Deutschland', 2, 'Name', 'UEFA Euro 2016 squads', 'Germany'),
        ('em2021-deutschland', 'Nenn einen Spieler aus dem deutschen EM-Kader 2021', 'kenner', 'Fußball-Europameisterschaft 2021/Deutschland', 2, 'Name', 'UEFA Euro 2020 squads', 'Germany'),
        ('wm2022-deutschland', 'Nenn einen Spieler aus dem deutschen WM-Kader 2022', 'kenner', 'Fußball-Weltmeisterschaft 2022/Deutschland', 3, 'Name', '2022 FIFA World Cup squads', 'Germany'),
        ('wm2014-deutschland', 'Nenn einen Spieler aus dem deutschen Weltmeister-Kader 2014', 'stammtisch', 'Fußball-Weltmeisterschaft 2014/Deutschland', 3, 'Spieler', '2014 FIFA World Cup squads', 'Germany'),
    ]:
        a, b = kader(de, tab, kopf, en, abschn, False)
        frage(id, text, stufe, 'person', a, b)

    # ---------------- Besondere Spiele (2026-12-18: „Fragen zu bestimmten besonderen Spielen“) ----------------
    # Antwort = eingesetzte Spieler (Startelf und Einwechslungen). de-Spielberichte nennen nur Eingesetzte, en auch die Ersatzbank:
    # der Abgleich lässt nur Eingesetzte übrig; Trainer stehen in en hinter „Manager:“ und fallen so heraus.
    for id, text, stufe, de, dt, en, et in [
        ('spiel-7-1', 'Nenn einen Spieler, der beim 7:1 Brasilien – Deutschland (WM 2014) spielte', 'kenner',
         'Fußball-WM-Halbfinale Brasilien – Deutschland 2014', 0, 'Brazil v Germany (2014 FIFA World Cup)', [5, 6]),
        ('spiel-wm-finale-2014', 'Nenn einen Spieler, der im WM-Finale 2014 (Deutschland – Argentinien) spielte', 'kenner',
         'Finale der Fußball-Weltmeisterschaft 2014', 0, '2014 FIFA World Cup final', [7, 8]),
        ('spiel-bern-1954', 'Nenn einen Spieler, der beim „Wunder von Bern“ 1954 spielte', 'nerd',
         'Wunder von Bern', 0, '1954 FIFA World Cup final', [8, 9]),
        ('spiel-jahrhundertspiel', 'Nenn einen Spieler, der im „Jahrhundertspiel“ Italien – Deutschland 1970 spielte', 'nerd',
         'Jahrhundertspiel', 0, 'Italy v West Germany (1970 FIFA World Cup)', [5, 6]),
        ('spiel-sevilla-1982', 'Nenn einen Spieler, der in der „Nacht von Sevilla“ 1982 spielte', 'nerd',
         'Nacht von Sevilla', 0, 'West Germany v France (1982 FIFA World Cup)', [6, 7]),
        ('spiel-wembley-1966', 'Nenn einen Spieler, der im WM-Finale 1966 (England – Deutschland) spielte', 'nerd',
         'Fußball-Weltmeisterschaft 1966/Finalrunde', 16, '1966 FIFA World Cup final', [7, 8]),
        ('spiel-wm-finale-1990', 'Nenn einen Spieler, der im WM-Finale 1990 (Deutschland – Argentinien) spielte', 'nerd',
         'Fußball-Weltmeisterschaft 1990/Finalrunde', 33, '1990 FIFA World Cup final', [8, 9]),
        ('spiel-wm-finale-2022', 'Nenn einen Spieler, der im WM-Finale 2022 (Argentinien – Frankreich) spielte', 'kenner',
         'Fußball-Weltmeisterschaft 2022/Finalrunde', 33, '2022 FIFA World Cup final', [7, 8]),
        ('spiel-wm-finale-2026', 'Nenn einen Spieler, der im WM-Finale 2026 (Spanien – Argentinien) spielte', 'kenner',
         'Fußball-Weltmeisterschaft 2026/Finalrunde', 67, '2026 FIFA World Cup final', [7, 8]),
        ('spiel-cl-finale-1997', 'Nenn einen Spieler, der im CL-Finale 1997 (Dortmund – Juventus) spielte', 'nerd',
         'UEFA-Champions-League-Finale 1997', 12, '1997 UEFA Champions League final', [8, 9]),
        ('spiel-cl-finale-1999', 'Nenn einen Spieler, der im CL-Finale 1999 (Man United – Bayern) spielte', 'nerd',
         'UEFA Champions League 1998/99', 17, '1999 UEFA Champions League final', [8, 9]),
        ('spiel-cl-finale-2005', 'Nenn einen Spieler, der im CL-Finale 2005 (Milan – Liverpool) spielte', 'nerd',
         'UEFA Champions League 2004/05', 23, '2005 UEFA Champions League final', [8, 9]),
        ('spiel-cl-finale-2012', 'Nenn einen Spieler, der im „Finale dahoam“ 2012 (Bayern – Chelsea) spielte', 'kenner',
         'UEFA-Champions-League-Finale 2012', 2, '2012 UEFA Champions League final', [8, 9]),
        ('spiel-cl-finale-2013', 'Nenn einen Spieler, der im CL-Finale 2013 (Dortmund – Bayern) spielte', 'kenner',
         'UEFA-Champions-League-Finale 2013', 1, '2013 UEFA Champions League final', [8, 9]),
        ('spiel-cl-finale-2020', 'Nenn einen Spieler, der im CL-Finale 2020 (PSG – Bayern) spielte', 'kenner',
         'UEFA-Champions-League-Finale 2020', 4, '2020 UEFA Champions League final', [9, 10]),
        ('spiel-cl-finale-2024', 'Nenn einen Spieler, der im CL-Finale 2024 (Dortmund – Real Madrid) spielte', 'kenner',
         'UEFA-Champions-League-Finale 2024', 4, '2024 UEFA Champions League final', [9, 10]),
        # Runde 5 (2026-12-18: „heute 200 Fragen“)
        ('spiel-wm-finale-1986', 'Nenn einen Spieler, der im WM-Finale 1986 (Argentinien – Deutschland) spielte', 'nerd',
         'Fußball-Weltmeisterschaft 1986/Finalrunde', 33, '1986 FIFA World Cup final', [9, 10]),
        ('spiel-wm-finale-1998', 'Nenn einen Spieler, der im WM-Finale 1998 (Brasilien – Frankreich) spielte', 'nerd',
         'Fußball-Weltmeisterschaft 1998/Finalrunde', 32, '1998 FIFA World Cup final', [7, 8]),
        ('spiel-wm-finale-2002', 'Nenn einen Spieler, der im WM-Finale 2002 (Deutschland – Brasilien) spielte', 'kenner',
         'Fußball-Weltmeisterschaft 2002/Finalrunde', 33, '2002 FIFA World Cup final', [7, 8]),
        ('spiel-wm-finale-2006', 'Nenn einen Spieler, der im WM-Finale 2006 (Italien – Frankreich) spielte', 'kenner',
         'Fußball-Weltmeisterschaft 2006/Finalrunde', 33, '2006 FIFA World Cup final', [8, 9]),
        ('spiel-wm-finale-2010', 'Nenn einen Spieler, der im WM-Finale 2010 (Niederlande – Spanien) spielte', 'kenner',
         'Fußball-Weltmeisterschaft 2010/Finalrunde', 33, '2010 FIFA World Cup final', [7, 8]),
        ('spiel-wm-finale-2018', 'Nenn einen Spieler, der im WM-Finale 2018 (Frankreich – Kroatien) spielte', 'kenner',
         'Fußball-Weltmeisterschaft 2018/Finalrunde', 33, '2018 FIFA World Cup final', [7, 8]),
        ('spiel-em-finale-1996', 'Nenn einen Spieler, der im EM-Finale 1996 (Deutschland – Tschechien) spielte', 'nerd',
         'Fußball-Europameisterschaft 1996/Finalrunde', 14, 'UEFA Euro 1996 final', [8, 9]),
        ('spiel-em-finale-2004', 'Nenn einen Spieler, der im EM-Finale 2004 (Portugal – Griechenland) spielte', 'nerd',
         'Fußball-Europameisterschaft 2004/Finalrunde', 13, 'UEFA Euro 2004 final', [7, 8]),
        ('spiel-em-finale-2008', 'Nenn einen Spieler, der im EM-Finale 2008 (Deutschland – Spanien) spielte', 'kenner',
         'Fußball-Europameisterschaft 2008/Finalrunde', 13, 'UEFA Euro 2008 final', [7, 8]),
        ('spiel-em-finale-2016', 'Nenn einen Spieler, der im EM-Finale 2016 (Portugal – Frankreich) spielte', 'kenner',
         'Fußball-Europameisterschaft 2016/Finalrunde', 29, 'UEFA Euro 2016 final', [7, 8]),
        ('spiel-em-finale-2021', 'Nenn einen Spieler, der im EM-Finale 2021 (Italien – England) spielte', 'kenner',
         'Fußball-Europameisterschaft 2021/Finalrunde', 41, 'UEFA Euro 2020 final', [7, 8]),
        ('spiel-em-finale-2024', 'Nenn einen Spieler, der im EM-Finale 2024 (Spanien – England) spielte', 'kenner',
         'Fußball-Europameisterschaft 2024/Finalrunde', 29, 'UEFA Euro 2024 final', [7, 8]),
        ('spiel-em-finale-1980', 'Nenn einen Spieler, der im EM-Finale 1980 (Deutschland – Belgien) spielte', 'nerd',
         'Fußball-Europameisterschaft 1980', 13, 'UEFA Euro 1980 final', [8, 9]),
        ('spiel-cl-finale-2001', 'Nenn einen Spieler, der im CL-Finale 2001 (Bayern – Valencia) spielte', 'nerd',
         'UEFA Champions League 2000/01', 30, '2001 UEFA Champions League final', [11, 12]),
        ('spiel-cl-finale-2002', 'Nenn einen Spieler, der im CL-Finale 2002 (Real – Leverkusen) spielte', 'kenner',
         'UEFA Champions League 2001/02', 30, '2002 UEFA Champions League final', [11, 12]),
        ('spiel-cl-finale-2008', 'Nenn einen Spieler, der im CL-Finale 2008 (Man United – Chelsea) spielte', 'kenner',
         'UEFA Champions League 2007/08', 23, '2008 UEFA Champions League final', [8, 9]),
        ('spiel-cl-finale-2009', 'Nenn einen Spieler, der im CL-Finale 2009 (Barcelona – Man United) spielte', 'kenner',
         'UEFA Champions League 2008/09', 23, '2009 UEFA Champions League final', [8, 9]),
        ('spiel-cl-finale-2010', 'Nenn einen Spieler, der im CL-Finale 2010 (Bayern – Inter) spielte', 'kenner',
         'UEFA Champions League 2009/10', 26, '2010 UEFA Champions League final', [8, 9]),
        ('spiel-cl-finale-2011', 'Nenn einen Spieler, der im CL-Finale 2011 (Barcelona – Man United) spielte', 'kenner',
         'UEFA Champions League 2010/11', 26, '2011 UEFA Champions League final', [8, 9]),
        ('spiel-cl-finale-2014', 'Nenn einen Spieler, der im CL-Finale 2014 (Real – Atlético) spielte', 'kenner',
         'UEFA Champions League 2013/14', 26, '2014 UEFA Champions League final', [8, 9]),
        ('spiel-cl-finale-2019', 'Nenn einen Spieler, der im CL-Finale 2019 (Tottenham – Liverpool) spielte', 'kenner',
         'UEFA Champions League 2018/19', 30, '2019 UEFA Champions League final', [10, 11]),
        ('spiel-cl-finale-2022', 'Nenn einen Spieler, der im CL-Finale 2022 (Liverpool – Real) spielte', 'kenner',
         'UEFA Champions League 2021/22', 30, '2022 UEFA Champions League final', [10, 11]),
        ('spiel-cl-finale-2023', 'Nenn einen Spieler, der im CL-Finale 2023 (Man City – Inter) spielte', 'kenner',
         'UEFA Champions League 2022/23', 30, '2023 UEFA Champions League final', [9, 10]),
        ('spiel-cl-finale-2025', 'Nenn einen Spieler, der im CL-Finale 2025 (PSG – Inter) spielte', 'kenner',
         'UEFA Champions League 2024/25', 23, '2025 UEFA Champions League final', [8, 9]),
        ('spiel-cl-finale-2026', 'Nenn einen Spieler, der im CL-Finale 2026 (PSG – Arsenal) spielte', 'kenner',
         'UEFA Champions League 2025/26', 24, '2026 UEFA Champions League final', [8, 9]),
    ]:
        frage(id, text, stufe, 'person', A(EN, en, et), A(DE, de, dt, stopp=()), hinweis='nur wer auf dem Platz stand: Startelf und Eingewechselte')
