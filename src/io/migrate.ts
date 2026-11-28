import { fill } from '../i18n'
import { PROJECT_VERSION } from '../model/types'
import { useSettings } from '../settings'

function invalid(key: string, vars: Record<string, string | number> = {}): Error {
  return new Error(fill(useSettings.getState().language, key, vars))
}

/**
 * Bring a parsed file up to PROJECT_VERSION.
 * Version 1 needs no transform of its own.
 * Version 2 adds Level.runs (built-in cabinet runs); older levels get an empty list.
 * Version 3 adds BuiltinRun.wardrobe; wardrobe runs without it get the defaults.
 * Later versions add a step here and bump PROJECT_VERSION.
 * Optional Budget.overrides and Budget.extras are absent on older files;
 * readers treat a missing field as unset, so those files load unchanged.
 * Optional Project.brief is the same: a file without it loads unchanged.
 * Optional ImportedAsset.fit too: absent means `uniform`, how every older import was fitted.
 * Optional Item.prop: absent means a player-placed item.
 * Optional Terrain.stripes: absent means no mowed stripes.
 * Optional MaterialRef.finish: absent means the library default finish.
 * Optional Opening.leaf: absent means painted.
 */
export function migrate(data: unknown): unknown {
  if (!data || typeof data !== 'object') {
    throw invalid('Not a valid Nestwright file.')
  }
  const record = data as Record<string, unknown>
  const version = record.version
  if (typeof version !== 'number' || !Number.isFinite(version)) {
    throw invalid('Not a valid Nestwright file: missing version.')
  }
  if (version > PROJECT_VERSION) {
    throw invalid('Not a valid Nestwright file: version {version} is newer than this app (version {current}).', {
      version,
      current: PROJECT_VERSION,
    })
  }
  if (version < 1) {
    throw invalid('Not a valid Nestwright file: unknown version {version}.', { version })
  }
  if (version < 2 && Array.isArray(record.levels)) {
    for (const level of record.levels as unknown[]) {
      if (level && typeof level === 'object') {
        const l = level as Record<string, unknown>
        if (!Array.isArray(l.runs)) l.runs = []
      }
    }
  }
  if (version < 3 && Array.isArray(record.levels)) {
    for (const level of record.levels as unknown[]) {
      const runs = level && typeof level === 'object' ? (level as Record<string, unknown>).runs : null
      if (!Array.isArray(runs)) continue
      for (const run of runs as unknown[]) {
        if (!run || typeof run !== 'object') continue
        const r = run as Record<string, unknown>
        if (r.kind === 'wardrobe' && !r.wardrobe) r.wardrobe = { fullHeight: false, doors: 'hinged', interior: 'mixed', open: false }
      }
    }
  }
  record.version = PROJECT_VERSION
  return record
}
