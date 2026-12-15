import { beforeEach, describe, expect, it, vi } from 'vitest';
const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('../../src/analytics/track', () => ({ track }));

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { BankruptcyScreen } from '../../src/components/BankruptcyScreen';
import { SeasonTransitionModal, type SeasonTransitionVariant } from '../../src/components/SeasonTransitionModal';
import { HOME_LINK_TEXT, HOME_URL } from '../../src/components/HomeLink';
import type { PersonalBests } from '../../src/engine/records';

const records: PersonalBests = {
  schemaVersion: 2,
  bestDaysSurvived: 0,
  bestPeakBalance: 0,
  bestSeasonReached: 0,
  mostDisastersSurvived: 0,
  bestHarvestStreak: 0,
  totalRunsCompleted: 1,
};

function renderBankruptcy(over: Partial<React.ComponentProps<typeof BankruptcyScreen>> = {}) {
  return render(
    <BankruptcyScreen
      daysPlayed={9}
      peakBalance={240}
      peakHarvestStreak={2}
      disastersSurvived={1}
      seasonReached={1}
      medal="none"
      records={records}
      newBests={new Set()}
      onRestart={vi.fn()}
      onReplayTutorial={vi.fn()}
      runHistory={[]}
      deathCause="fed_the_taxman"
      {...over}
    />,
  );
}

function renderModal(variant: SeasonTransitionVariant, currentDay: number) {
  return render(
    <SeasonTransitionModal
      variant={variant}
      currentDay={currentDay}
      coinBalance={variant === 'failed' ? 60 : 900}
      peakBalance={900}
      onContinue={vi.fn()}
      onEndRun={vi.fn()}
      onRestart={vi.fn()}
    />,
  );
}

function homeLink() {
  return screen.getByRole('link', { name: HOME_LINK_TEXT });
}

// jsdom can't navigate; stop the default action so a click only exercises our handler.
function click(el: HTMLElement) {
  const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
  ev.preventDefault();
  fireEvent(el, ev);
}

beforeEach(() => {
  track.mockClear();
});

describe('HomeLink on run-ending screens (030 D1)', () => {
  it('uses the exact wording and opens the itch.io creator page in a new tab', () => {
    expect(HOME_LINK_TEXT).toBe('More small games that end →');
    expect(HOME_URL).toBe('https://shmoula.itch.io');
    renderBankruptcy();
    const link = homeLink();
    expect(link).toHaveAttribute('href', 'https://shmoula.itch.io');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it('sits on the bankruptcy screen ahead of the stats, so it is above the fold', () => {
    renderBankruptcy();
    const link = homeLink();
    const firstStat = screen.getByText('Days Survived');
    // DOCUMENT_POSITION_FOLLOWING: the stat comes after the link in document order.
    expect(link.compareDocumentPosition(firstStat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('tracks home_link_clicked from the bankruptcy screen', () => {
    renderBankruptcy({ daysPlayed: 9 });
    click(homeLink());
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('home_link_clicked', {
      surface: 'bankruptcy_screen',
      outcome: 'bankrupt',
      day_reached: 9,
    });
  });

  it('tracks a middle-click (auxclick, button 1), which opens the link without a click event', () => {
    renderBankruptcy({ daysPlayed: 9 });
    fireEvent(homeLink(), new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('home_link_clicked', {
      surface: 'bankruptcy_screen',
      outcome: 'bankrupt',
      day_reached: 9,
    });
  });

  it('ignores a right-button auxclick, which only opens the context menu', () => {
    renderBankruptcy();
    fireEvent(homeLink(), new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 2 }));
    expect(track).not.toHaveBeenCalled();
  });

  it.each([
    ['failed', 20, 'season_failed'],
    ['victory', 80, 'won'],
  ] as const)('shows on the %s season modal and tracks its outcome', (variant, day, outcome) => {
    renderModal(variant, day);
    click(homeLink());
    expect(track).toHaveBeenCalledWith('home_link_clicked', {
      surface: 'season_modal',
      outcome,
      day_reached: day,
    });
  });

  it('is absent from the passed modal, which is mid-run', () => {
    renderModal('passed', 21);
    expect(screen.queryByRole('link', { name: HOME_LINK_TEXT })).not.toBeInTheDocument();
  });

  it('keeps the modal primary action focused, not the link', () => {
    renderModal('failed', 20);
    expect(screen.getByRole('button', { name: /start new run/i })).toHaveFocus();
  });

  it('passes axe on every screen that carries it', async () => {
    for (const r of [() => renderBankruptcy(), () => renderModal('failed', 20), () => renderModal('victory', 80)]) {
      const { container, unmount } = r();
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }
  });
});
