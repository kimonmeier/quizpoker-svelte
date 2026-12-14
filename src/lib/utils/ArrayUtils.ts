export class ArrayUtils {
	public static sumField<T>(array: T[], field: keyof T): number {
		return array.reduce((total, entry) => total + ((entry[field] as number) ?? 0), 0);
	}
}
