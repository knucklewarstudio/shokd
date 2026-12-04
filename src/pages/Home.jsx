const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import Start from '@/pages/Start';
import SiteHeader from '@/components/landing/SiteHeader';
import GridPreview from '@/components/landing/GridPreview';
import LaunchMenu from '@/components/menu/LaunchMenu';
import '@/styles/broadcast.css';

const HERO_IMAGE =
  'https://media.db.com/images/public/6b04f369028ba01e337d2ab5/409709256a08b647ef254aa84f2e8de3_generated_f4c6b19e.jpg';

const TICKER = [
  'Shokd \u00b7 card game of current & control',
  'Classic',
  'Control',
  '2v2',
  'Assassins',
  'Free-for-all',
  '99 Nodes',
  '18 Cap Home Bases',
  'Cards',
  'Commands',
  'Voltage',
];

export default function Home() {
  const { isAuthenticated } = useAuth();
  const [playOpen, setPlayOpen] = useState(false);

  // Signed-out visitors get the logo start screen; players land in the lobby.
  if (!isAuthenticated) return <Start />;

  return (
    <div className="bc-pg">
      <SiteHeader />

      <section className={cn('bc-hero', playOpen && 'bc-hero-open')}>
        <div className="bc-hbg">
          <img src={HERO_IMAGE} alt="Two glowing home bases facing each other across a dark grid" />
        </div>

        <div className="bc-hero-cols">
          <div className="bc-hin">
            <div className="bc-live bc-mono">
              <i />
              Card game of current &amp; control
            </div>

            <div className="bc-board">
              <div className="bc-side">
                <div className="bc-mono">You</div>
                <h3 className="bc-disp">Home Base</h3>
                <div className="bc-num bc-disp">5</div>
              </div>
              <div className="bc-vs bc-disp">VS</div>
              <div className="bc-side bc-r">
                <div className="bc-mono">Bot</div>
                <h3 className="bc-disp">Home Base</h3>
                <div className="bc-num bc-disp">5</div>
              </div>
            </div>

            <div className="bc-hero-body">
              <div className="bc-hero-copy">
                <h1 className="bc-disp bc-h1">SHOKD</h1>
                <p className="bc-lead">
                  Ninety-nine Nodes. Two Home Bases. Deploy Units, wire up Generators, supercharge them, and shut the
                  enemy Home Base down before they do it to you.
                </p>

                <div className="bc-cta">
                  <Link className="bc-btn bc-p bc-mono" to="/tutorial">
                    New Player Tutorial
                  </Link>
                  <button
                    type="button"
                    onClick={() => setPlayOpen((open) => !open)}
                    aria-expanded={playOpen}
                    aria-controls="home-play-panel"
                    className="bc-btn bc-g bc-mono"
                  >
                    Choose your mode &rarr;
                  </button>
                  <Link className="bc-btn bc-g bc-mono" to="/deck">
                    Deck builder &rarr;
                  </Link>
                </div>

                <dl className="bc-scorebug">
                  <div className="bc-sb">
                    <dt className="bc-mono">Grid</dt>
                    <dd className="bc-disp">7&ndash;13</dd>
                  </div>
                  <div className="bc-sb">
                    <dt className="bc-mono">Cards</dt>
                    <dd className="bc-disp">15 kinds</dd>
                  </div>
                  <div className="bc-sb">
                    <dt className="bc-mono">Home Base</dt>
                    <dd className="bc-disp">18 Cap</dd>
                  </div>
                </dl>
              </div>

              {playOpen && (
                <div className="bc-playbar" id="home-play-panel">
                  <LaunchMenu compact />
                </div>
              )}
            </div>
          </div>
        </div>

        {!playOpen && <GridPreview />}

        <div className="bc-ticker">
          <div className="bc-tk">
            {[...TICKER, ...TICKER].map((item, index) => (
              <span key={`${item}-${index}`}>{item}</span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}