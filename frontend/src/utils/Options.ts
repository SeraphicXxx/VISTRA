/** Return the option that equals the value, or undefined when none match. */
export function toOption<T extends string>(
    options: readonly T[],
    value: string | null | undefined,
): T | undefined {
    return options.find((option) => option === value);
}
