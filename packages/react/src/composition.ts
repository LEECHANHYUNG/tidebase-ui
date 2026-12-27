/**
 * Is this key part of putting a character together, as in Korean, instead of a key of its
 * own? In Safari the character is complete before the key that completes it arrives, so
 * `isComposing` is already false there. 229 is the code for a key that went to the input
 * method, and every browser still sends it.
 */
export const isComposing = (event: KeyboardEvent) => event.isComposing || event.keyCode === 229;
