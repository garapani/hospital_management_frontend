/** A single destination in the primary navigation. */
export interface NavItem {
  label: string;
  icon: string;
  route: string;
  /** Highlight only this exact route; by default descendant routes (e.g. detail pages) also highlight. */
  exact?: boolean;
  /** Paths that share the route prefix but belong to another navigation entry. */
  excludePaths?: string[];
  /** Extra terms staff may search for (abbreviations, alternative names). */
  keywords?: string[];
}

/** A labelled group of navigation destinations. */
export interface NavSection {
  label: string;
  items: NavItem[];
}

/** Normalises a URL to a pathname without query, fragment, or trailing slash. */
export function normalizeNavPath(url: string): string {
  const path = url.split(/[?#]/)[0].trim();
  if (!path.startsWith('/')) {
    return `/${path}`.replace(/\/+$/, '') || '/';
  }
  return path.replace(/\/+$/, '') || '/';
}

/** Whether a navigation item should be highlighted for the current URL. */
export function isNavItemActive(currentUrl: string, item: NavItem): boolean {
  const current = normalizeNavPath(currentUrl);
  const target = normalizeNavPath(item.route);
  if (
    item.excludePaths?.some((excluded) => {
      const excludedPath = normalizeNavPath(excluded);
      return current === excludedPath || current.startsWith(`${excludedPath}/`);
    })
  ) {
    return false;
  }
  return (
    current === target || (!item.exact && current.startsWith(`${target}/`))
  );
}

/**
 * Filters navigation sections by a free-text query. Matching a section label keeps every item in
 * that section; otherwise items match on their own label, route, or search keywords.
 */
export function filterNavSections(
  sections: NavSection[],
  query: string,
): { sections: NavSection[]; matchCount: number } {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return {
      sections,
      matchCount: sections.reduce(
        (count, section) => count + section.items.length,
        0,
      ),
    };
  }

  let matchCount = 0;
  const filtered = sections
    .map((section) => {
      const labelMatches = section.label.toLowerCase().includes(needle);
      const items = labelMatches
        ? section.items
        : section.items.filter((item) => {
            const haystack = [item.label, item.route, ...(item.keywords ?? [])]
              .join(' ')
              .toLowerCase();
            return haystack.includes(needle);
          });
      matchCount += items.length;
      return { ...section, items };
    })
    .filter((section) => section.items.length > 0);

  return { sections: filtered, matchCount };
}
