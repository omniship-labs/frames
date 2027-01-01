// One twelfth of the frames in print.ts, so they run side by side and none fills the memory.
process.env.PART = '10'; await import('./print.ts');
