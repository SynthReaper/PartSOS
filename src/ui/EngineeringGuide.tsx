import { BRAND_BEARING_SUFFIX_RULES } from '../data/brandSuffixes';
import { BEARING_DIMENSIONS, SENSOR_MODEL_CATALOG, VBELT_PROFILES } from '../data/catalog';

export function EngineeringGuide() {
  const bearingCount = Object.keys(BEARING_DIMENSIONS).length;
  const beltCount = Object.keys(VBELT_PROFILES).length;
  const sensorCount = SENSOR_MODEL_CATALOG.length;

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="step-kicker">ZERO AI · DETERMINISTIC RULES &amp; HONEST LIMITS</span>
          <h2>Engineering Rules, Per-Brand Suffix Maps &amp; Verification Boundaries</h2>
        </div>
      </div>

      <div className="guide-grid">
        <div className="guide-card">
          <h3>Why Zero AI for Spare-Part Compatibility?</h3>
          <p>
            An LLM or pure fuzzy search sees <code>6205-2RS</code> and <code>6206-2RS</code> as 88% similar strings—or confuses <code>PNP</code> and <code>NPN</code> proximity sensors. In a factory, a hallucinated match stops a line twice or damages a PLC input.
          </p>
          <p>
            PartSOS parses structured physical &amp; electrical parameters first ({bearingCount} ISO 15 bearings, {beltCount} ISO 4184 V-belt sections, {sensorCount} IEC 60947-5-2 sensors). Trigram text similarity is used <strong>strictly as a tie-breaker inside the same tier</strong>—never to approve fitment.
          </p>
        </div>

        <div className="guide-card">
          <h3>Per-Brand Bearing Suffix Equivalence</h3>
          <table className="spec-table">
            <thead>
              <tr>
                <th>Brand</th>
                <th>Double Contact Seal</th>
                <th>Non-Contact Seal</th>
                <th>Double Metal Shield</th>
              </tr>
            </thead>
            <tbody>
              {(['SKF', 'FAG', 'NSK', 'NTN'] as const).map((b) => {
                const rules = BRAND_BEARING_SUFFIX_RULES[b];
                const cSeal = rules.find((r) => r.closure === 'CONTACT_SEAL_2RS')?.canonicalSuffix ?? '-';
                const ncSeal = rules.find((r) => r.closure === 'NON_CONTACT_SEAL_2RZ')?.canonicalSuffix ?? '-';
                const sh = rules.find((r) => r.closure === 'METAL_SHIELD_2Z')?.canonicalSuffix ?? '-';
                return (
                  <tr key={b}>
                    <td><strong>{b}</strong></td>
                    <td><code>{cSeal}</code></td>
                    <td><code>{ncSeal}</code></td>
                    <td><code>{sh}</code></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="guide-card">
          <h3>GST Paperwork &amp; Legal Honesty</h3>
          <ul>
            <li><strong>Default mode = Direct Sale on Consignor&apos;s Tax Invoice:</strong> lowest compliance risk when transferring a spare between neighbouring MIDC units.</li>
            <li><strong>Borrow &amp; Replace advisory:</strong> Under CGST Section 7, returning a <em>different</em> new part later may be treated as a barter/exchange (taxable supply). PartSOS prepares CGST Rule 55 fields as a data sheet and explicitly leaves statutory document choice to the factory&apos;s CA.</li>
            <li><strong>E-Way Bill:</strong> Automatic warning whenever consignment value exceeds ₹50,000.</li>
          </ul>
        </div>

        <div className="guide-card">
          <h3>MIDC Cluster Rollout &amp; Honest Limits</h3>
          <ul>
            <li><strong>Phase 1 (5–10 units in Hingna MIDC):</strong> Onboard 2–3 local bearing/belt dealers as guaranteed supply + 5 SME plants as buyers with blind-stock privacy.</li>
            <li><strong>Phase 2 (Multi-cluster):</strong> Expand to Butibori MIDC &amp; MIHAN with WhatsApp stale-stock pings every 30 days.</li>
            <li><strong>Known limits stated upfront:</strong> All demo factories/dealers shown here are synthetic placeholders; limiting speeds &amp; cage materials must be confirmed on OEM datasheets before fitting; zero external messaging API keys required (uses <code>wa.me</code> fallback + multi-tab <code>BroadcastChannel</code> live sync).</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
