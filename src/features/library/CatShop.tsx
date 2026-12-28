import { useState } from "react";
import { cats, type CatSprite } from "./catSprites";
import { catUnlocks, XP_PER_LEVEL, type CatProgress } from "./catProgress";

const PREVIEW = 96;

function CatPreview({ cat }: { cat: CatSprite }) {
  const idle = cat.animations.idle;
  return (
    <div
      className={`cat-preview${cat.pixelated ? " pixelated" : ""}`}
      aria-hidden="true"
      style={{
        backgroundImage: `url("${idle.src}")`,
        backgroundSize: `${idle.frames * PREVIEW}px ${PREVIEW}px`,
      }}
    />
  );
}

interface Props {
  progress: CatProgress;
  onBuy: (catId: string) => Promise<void>;
  onToggleRoam: (catId: string, active: boolean) => Promise<void>;
}

export default function CatShop({ progress, onBuy, onToggleRoam }: Props) {
  const [pending, setPending] = useState<string | null>(null);
  const xpPercent = Math.min(100, Math.round((progress.xpIntoLevel / XP_PER_LEVEL) * 100));

  const act = (catId: string, change: () => Promise<void>) => {
    setPending(catId);
    change().finally(() => setPending((current) => (current === catId ? null : current)));
  };

  return (
    <section className="card cat-shop" aria-label="Cat companions">
      <div className="cat-shop-head">
        <div>
          <span className="script">reading companions</span>
          <h2>Cat companions</h2>
        </div>
        <div className="cat-progress">
          <div className="cat-level">Level {progress.level}</div>
          <div className="cat-xp">
            <div className="cat-xp-track" role="progressbar" aria-label="XP to next level"
              aria-valuemin={0} aria-valuemax={XP_PER_LEVEL} aria-valuenow={progress.xpIntoLevel}>
              <div className="cat-xp-fill" style={{ width: `${xpPercent}%` }} />
            </div>
            <span>{progress.xpIntoLevel} / {XP_PER_LEVEL} XP to level {progress.level + 1}</span>
          </div>
          <div className="cat-coins">Coins <strong>{progress.coins}</strong></div>
        </div>
      </div>
      <p className="cat-shop-lede">
        Every finished book earns XP and coins. Reach a cat&apos;s level, then buy it with coins
        and choose which of your cats roam the library.
      </p>
      <div className="cat-grid">
        {cats.map((cat) => {
          const unlock = catUnlocks[cat.id] ?? { level: 1, price: 0 };
          const owned = progress.owned.find((item) => item.catId === cat.id);
          const unlocked = progress.level >= unlock.level;
          const canAfford = progress.coins >= unlock.price;
          const busy = pending === cat.id;
          return (
            <div
              key={cat.id}
              className={`cat-card${owned ? " owned" : unlocked ? " available" : " locked"}`}
            >
              <CatPreview cat={cat} />
              <h3>{cat.name}</h3>
              {owned ? (
                <>
                  <span className="cat-card-status">Level {unlock.level} · Owned</span>
                  <button
                    type="button"
                    className={`cat-roam-toggle${owned.active ? " on" : ""}`}
                    aria-pressed={owned.active}
                    disabled={busy}
                    onClick={() => act(cat.id, () => onToggleRoam(cat.id, !owned.active))}
                  >
                    {owned.active ? "Roaming" : "Resting"}
                  </button>
                </>
              ) : unlocked ? (
                <>
                  <span className="cat-card-status">Level {unlock.level} · {unlock.price} coins</span>
                  <button
                    type="button"
                    className="cat-buy"
                    disabled={busy || !canAfford}
                    onClick={() => act(cat.id, () => onBuy(cat.id))}
                  >
                    Buy for {unlock.price} coins
                  </button>
                  {!canAfford && (
                    <span className="cat-card-note">Need {unlock.price - progress.coins} more coins</span>
                  )}
                </>
              ) : (
                <>
                  <span className="cat-card-status">
                    Reach level {unlock.level} · {unlock.price} coins
                  </span>
                  <span className="cat-locked-badge">Locked until level {unlock.level}</span>
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
