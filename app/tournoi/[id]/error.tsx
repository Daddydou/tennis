'use client'; // Les error boundaries sont des Client Components.

/**
 * Même écran d'erreur que le reste de l'app, mais placé ICI pour que le
 * bandeau et les onglets du tournoi restent affichés : quand un seul onglet
 * plante, on passe à un autre sans repartir de l'accueil.
 */
export { default } from '@/app/error';
