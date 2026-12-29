import { Limits } from "../components/PublicCommon.tsx";
export default function Home() {
  return (
    <div className="public-page home-page">
      <section className="product-hero">
        <div>
          <h1>
            Agree on the work.
            <br />
            Get paid by milestone.
          </h1>
          <p className="lead">
            For independent developers and small studios taking on fixed-price
            projects with overseas clients. Put scope, exclusions, acceptance
            rules and milestone payments in one fixed agreement.
          </p>
          <div className="cta-row">
            <a className="button-link" href="/demo">
              Try an example order
            </a>
            <a className="button-link secondary" href="/app/projects/new">
              Create an order
            </a>
          </div>
          <a className="inline-link" href="/verify">
            Inspect the public verification record →
          </a>
          <p className="muted">
            Explore without a wallet. Creating and funding an order require a
            Testnet participant wallet.
          </p>
        </div>
        <article className="sample-agreement">
          <h2>A client portal, with a clear finish line.</h2>
          <span className="sample-label">
            Synthetic project · explanatory material
          </span>
          <dl>
            <dt>In scope</dt>
            <dd>React project dashboard, project status API and CSV export.</dd>
            <dt>Excluded</dt>
            <dd>Billing integration, mobile apps and ongoing hosting.</dd>
            <dt>Acceptance</dt>
            <dd>
              Filter projects by status; export matches visible rows; reproduce
              from a fixed source commit.
            </dd>
          </dl>
          <ol className="sample-stages">
            <li>
              <span>Portal & API</span>
              <strong>10 DemoUSD</strong>
            </li>
            <li>
              <span>Export & handoff</span>
              <strong>10 DemoUSD</strong>
            </li>
          </ol>
          <p>
            <strong>Illustrative funding state:</strong> 20 DemoUSD unallocated;
            0 settled; 0 withdrawn.
          </p>
          <small>
            This teaching example is not the original historical terms and does
            not claim a matching contract digest.
          </small>
        </article>
      </section>
      <section className="value-spread">
        <div>
          <h2>For the person building.</h2>
          <p>
            Agree on the scope before work starts. The client escrows the full
            price. Each milestone has a defined delivery and payment condition.
          </p>
        </div>
        <div>
          <h2>For the person commissioning.</h2>
          <p>
            See deliverables and acceptance rules before funding. Review each
            stage. Follow a defined overdue or dispute path if the project goes
            off course.
          </p>
        </div>
      </section>
      <section className="process-section" id="how-it-works">
        <h2>From brief to withdrawal.</h2>
        <ol className="process-list">
          <li>
            <strong>Agree the scope</strong>
            <p>Fix exclusions, milestones, roles and review windows.</p>
          </li>
          <li>
            <strong>Client escrows in full</strong>
            <p>One isolated contract holds the project’s test funds.</p>
          </li>
          <li>
            <strong>Deliver & review in stages</strong>
            <p>
              Approval or an eligible timeout transaction settles each stage.
            </p>
          </li>
          <li>
            <strong>Withdraw to your wallet</strong>
            <p>Send a separate withdrawal transaction for assigned funds.</p>
          </li>
        </ol>
      </section>
      <section className="home-boundaries">
        <h2>Clear rules include the difficult cases.</h2>
        <Limits />
      </section>
      <section className="verification-invite">
        <div>
          <h2>Follow the evidence.</h2>
          <p>
            Archived records cover four script funds paths and the normal
            two-stage browser wallet path. The other three browser paths remain
            pending.
          </p>
          <p className="muted">
            Sources: evidence/testnet.json, evidence/browser-normal.json and
            evidence/browser-verification.json. Full dates, receipts and limits
            are on the verification page.
          </p>
        </div>
        <a className="button-link secondary" href="/verify">
          Open public verification
        </a>
      </section>
    </div>
  );
}
