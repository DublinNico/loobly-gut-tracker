// =============================================================================
// hooks/useRevealCard.ts: brings a warning card into view when it's asked for
// -----------------------------------------------------------------------------
// Ticking Blood, Black, Chest pain and the like opens a card under the chips. On
// a small phone, or with large text, that is below the visible part of the form,
// so nobody would see it. This scrolls the form to the card itself (not to its
// heading). Used by Log stool and Log heartburn.
//
// The form reports where things are (onLayout); they're kept in refs, because
// nothing needs drawing again when they change.
// An edit that OPENS with a card does not jump: only a tick asks for it.
// =============================================================================
import { useRef, type ComponentRef, type RefObject } from 'react';
import type { LayoutChangeEvent, ScrollView } from 'react-native';

import { scrollToCard } from '@/lib/layout';

export function useRevealCard(scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>, reduceMotion: boolean) {
  const viewHeight = useRef(0); // the part of the form you can see
  const bodyY = useRef(0); // the form, under the coloured top
  const sectionY = useRef(0); // the section with the chips and the card, in the form
  const cards = useRef(new Map<string, { y: number; height: number }>()); // each card, in its section
  const wanted = useRef<string | null>(null); // the card a tick just asked for, not laid out yet

  function scrollTo(card: { y: number; height: number }) {
    const y = scrollToCard(bodyY.current + sectionY.current, card.y, card.height, viewHeight.current);
    scrollRef.current?.scrollTo({ y, animated: !reduceMotion });
  }

  return {
    onViewLayout: (e: LayoutChangeEvent) => void (viewHeight.current = e.nativeEvent.layout.height),
    onBodyLayout: (e: LayoutChangeEvent) => void (bodyY.current = e.nativeEvent.layout.y),
    onSectionLayout: (e: LayoutChangeEvent) => void (sectionY.current = e.nativeEvent.layout.y),
    onCardLayout: (title: string, e: LayoutChangeEvent) => {
      const { y, height } = e.nativeEvent.layout;
      cards.current.set(title, { y, height });
      if (wanted.current !== title) return;
      wanted.current = null;
      scrollTo({ y, height });
    },
    /**
     * After a tick. `title` = the card it asks for, or null (an ordinary chip, or
     * one unticked). `showing`: that card is on the form already (Vomiting after
     * Trouble swallowing), so it won't be laid out again: go there now.
     */
    reveal: (title: string | null, showing: boolean) => {
      const card = title !== null && showing ? cards.current.get(title) : undefined;
      wanted.current = card ? null : title;
      if (card) scrollTo(card);
    },
    /** To the top of the form ("When was it?"). */
    scrollToBody: () => scrollRef.current?.scrollTo({ y: bodyY.current, animated: !reduceMotion }),
  };
}
