"use client";

// Whose game the page is on, for the small parts that are everywhere and aren't handed it: a team's mark, its letters in a line, a player's picture (team.tsx).
import { createContext, useContext } from "react";
import { NFL } from "./sports";

export const LeagueContext = createContext(NFL);
export const useLeague = () => useContext(LeagueContext);
