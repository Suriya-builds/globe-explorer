import { SKINS, SLOTS } from '../utils/shop';
import { formatNumber } from '../utils/format';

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

/** The skin shop: spend coins from games on looks for the globe, pins and cards. */
export default function Shop({ profile, onBuy, onEquip, onClose }) {
  return (
    <section className="passport shop" aria-labelledby="shop-title">
      <div className="passport__cover">
        <h2 id="shop-title">Skin shop</h2>
        <Coins coins={profile.coins} className="coins--cover" />
        <button type="button" className="btn-game btn-game--ghost btn-game--small" onClick={onClose}>
          Back to games
        </button>
      </div>
      <p className="shop__lede">Every game pays coins: more for a high score, a long streak, the daily trip and new stamps. Coins only buy looks.</p>
      {SLOTS.map((slot) => (
        <div key={slot.id} className="shop__slot">
          <h3 className="passport__heading">{slot.label}</h3>
          <p className="shop__blurb">{slot.blurb}</p>
          <ul className="skins" aria-label={slot.label}>
            {SKINS.filter((s) => s.slot === slot.id).map((skin) => {
              const owned = Boolean(profile.owned[skin.id]);
              const inUse = profile.equipped[slot.id] === skin.id;
              const short = skin.price - profile.coins;
              let action;
              if (inUse) {
                action = (
                  <button type="button" className="skin__btn skin__btn--on" disabled>
                    In use
                  </button>
                );
              } else if (owned) {
                action = (
                  <button type="button" className="skin__btn" onClick={() => onEquip(skin.id)} aria-label={`Use ${skin.name}`}>
                    Use
                  </button>
                );
              } else if (short > 0) {
                action = (
                  <button type="button" className="skin__btn skin__btn--locked" disabled aria-label={`${skin.name}: ${formatNumber(skin.price)} coins, ${formatNumber(short)} more needed`}>
                    {formatNumber(short)} more
                  </button>
                );
              } else {
                action = (
                  <button type="button" className="skin__btn skin__btn--buy" onClick={() => onBuy(skin.id)} aria-label={`Buy ${skin.name} for ${formatNumber(skin.price)} coins`}>
                    Buy
                  </button>
                );
              }
              return (
                <li key={skin.id} className={`skin${inUse ? ' is-on' : ''}${owned ? ' is-owned' : ''}`}>
                  <span
                    className={`skin__swatch skin__swatch--${slot.id}`}
                    aria-hidden="true"
                    style={{ '--a': skin.swatch[0], '--b': skin.swatch[1], '--c': skin.swatch[2] }}
                  />
                  <span className="skin__text">
                    <span className="skin__name">{skin.name}</span>
                    <span className="skin__blurb">{skin.blurb}</span>
                  </span>
                  <span className="skin__price">{owned ? (skin.price === 0 ? 'Free' : 'Owned') : <Coins coins={skin.price} />}</span>
                  {action}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
