import { useState } from 'react';
import { GLOBE_STYLES, SKIN_BY_ID, SKINS, SLOTS } from '../utils/shop';
import { EARTH_TEXTURES } from '../utils/textures';
import { formatNumber } from '../utils/format';
import { drawnPreview } from '../utils/drawnGlobes';

/** The coin count with a coin, for the menu and the shop. */
export function Coins({ coins, className = '' }) {
  return (
    <span className={`coins ${className}`}>
      <span className="coins__coin" aria-hidden="true">
        ★
      </span>
      <span>
        {formatNumber(coins)}
        <span className="visually-hidden"> coins</span>
      </span>
    </span>
  );
}

const WHERE = {
  globe: 'the globe on the menu and in every game',
  pin: 'the rings and trails on the globe',
  card: 'every question card',
  sky: 'the sky on every screen',
};

/** A little picture of what a skin looks like; globe styles show the real Earth image. */
function Swatch({ skin, features }) {
  const style = { '--a': skin.swatch[0], '--b': skin.swatch[1], '--c': skin.swatch[2] };
  const look = GLOBE_STYLES[skin.id];
  if (look?.drawn) {
    const url = drawnPreview(look.drawn, features);
    if (url) style.backgroundImage = `url(${url})`;
    style.borderColor = look.atmosphere;
    return <span className={`skin__swatch skin__swatch--${skin.slot}${url ? ' skin__swatch--photo' : ''}${look.sharp ? ' is-sharp' : ''}`} aria-hidden="true" style={style} />;
  }
  if (look) {
    style.backgroundImage = `url(${EARTH_TEXTURES[look.image]})`;
    if (look.preview) style.filter = look.preview;
    style.borderColor = look.atmosphere;
  }
  return <span className={`skin__swatch skin__swatch--${skin.slot}${look ? ' skin__swatch--photo' : ''}`} aria-hidden="true" style={style} />;
}

/**
 * The skin shop: spend coins from games on looks for the globe, pins, cards
 * and sky. "Try" shows a skin on the real globe and page before buying; it
 * goes back when the player leaves the shop unless they buy it.
 */
export default function Shop({ profile, previewId = null, onPreview, onBuy, onEquip, onClose, features = [] }) {
  const [news, setNews] = useState(null);
  const previewing = previewId ? SKIN_BY_ID.get(previewId) : null;

  const buy = (skin) => {
    onBuy(skin.id);
    onPreview?.(null);
    setNews(`${skin.name} is on! You’ll see it on ${WHERE[skin.slot]}.`);
  };
  const use = (skin) => {
    onEquip(skin.id);
    onPreview?.(null);
    setNews(`${skin.name} is on.`);
  };

  return (
    <section className="passport shop" aria-labelledby="shop-title">
      <div className="passport__cover">
        <h2 id="shop-title">Skin shop</h2>
        <Coins coins={profile.coins} className="coins--cover" />
        <button type="button" className="btn-game btn-game--ghost btn-game--small" onClick={onClose}>
          Back to games
        </button>
      </div>
      {previewing ? (
        <div className="shop__try" role="status">
          <p>
            Trying on <strong>{previewing.name}</strong>. Look at the {previewing.slot === 'sky' ? 'sky' : previewing.slot === 'card' ? 'card frame below' : 'globe'}.
            It goes back when you leave, unless you buy it.
          </p>
          <div className="shop__try-actions">
            {!previewing.earn && profile.coins >= previewing.price && (
              <button type="button" className="skin__btn skin__btn--buy" onClick={() => buy(previewing)}>
                Buy for {formatNumber(previewing.price)}
              </button>
            )}
            <button type="button" className="skin__btn" onClick={() => onPreview(null)}>
              Stop trying
            </button>
          </div>
        </div>
      ) : news ? (
        <p className="shop__news" role="status">
          {news}
        </p>
      ) : (
        <p className="shop__lede">Every game pays coins: more for a high score, a long streak, the daily trip and new stamps. Tap Try to see a skin on the globe before you buy it. Coins only buy looks. Some globes can’t be bought: you earn them on the World Tour.</p>
      )}
      {SLOTS.map((slot) => (
        <div key={slot.id} className="shop__slot">
          <h3 className="passport__heading">{slot.label}</h3>
          <p className="shop__blurb">{slot.blurb}</p>
          {slot.id === 'card' && <div className="postcard shop__card-demo" aria-hidden="true"><div className="postcard__inner">Your question cards look like this</div></div>}
          <ul className="skins" aria-label={slot.label}>
            {SKINS.filter((s) => s.slot === slot.id).map((skin) => {
              const owned = Boolean(profile.owned[skin.id]);
              const inUse = profile.equipped[slot.id] === skin.id;
              const trying = previewId === skin.id;
              const short = skin.price - profile.coins;
              const buttons = [];
              if (inUse) {
                buttons.push(
                  <span key="on" className="skin__tag">
                    ✓ In use
                  </span>,
                );
              } else if (owned) {
                buttons.push(
                  <button key="use" type="button" className="skin__btn skin__btn--use" onClick={() => use(skin)} aria-label={`Use ${skin.name}`}>
                    Use
                  </button>,
                );
              } else {
                buttons.push(
                  <button
                    key="try"
                    type="button"
                    className={`skin__btn skin__btn--try${trying ? ' is-on' : ''}`}
                    onClick={() => onPreview(trying ? null : skin.id)}
                    aria-pressed={trying}
                    aria-label={`Try ${skin.name}`}
                  >
                    {trying ? 'Trying' : 'Try'}
                  </button>,
                );
                buttons.push(
                  skin.earn ? (
                    <span key="earn" className="skin__short skin__earn" aria-label={`${skin.name}: earned on the World Tour`}>
                      ✈️ Tour prize
                    </span>
                  ) : short > 0 ? (
                    <span key="short" className="skin__short" aria-label={`${skin.name}: ${formatNumber(skin.price)} coins, ${formatNumber(short)} more needed`}>
                      {formatNumber(short)} more
                    </span>
                  ) : (
                    <button key="buy" type="button" className="skin__btn skin__btn--buy" onClick={() => buy(skin)} aria-label={`Buy ${skin.name} for ${formatNumber(skin.price)} coins`}>
                      Buy
                    </button>
                  ),
                );
              }
              return (
                <li key={skin.id} className={`skin${inUse ? ' is-on' : ''}${trying ? ' is-trying' : ''}`}>
                  <Swatch skin={skin} features={features} />
                  <span className="skin__text">
                    <span className="skin__name">{skin.name}</span>
                    <span className="skin__blurb">{skin.blurb}</span>
                    <span className="skin__price">{owned ? (skin.price === 0 ? 'Free' : skin.earn ? 'Earned' : 'Owned') : skin.earn ? 'Not for sale' : <Coins coins={skin.price} />}</span>
                  </span>
                  <span className="skin__actions">{buttons}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
