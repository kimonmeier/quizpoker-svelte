export default class StringHelper {
	public static hashCode(value: string): number {
		let hash = 0;
		for (let i = 0; i < value.length; i++) {
			hash = (hash << 5) - hash + value.charCodeAt(i);
			hash = hash & hash; // Convert to 32bit integer
		}
		return hash;
	}

	/// Kryptografisch zufällig, weil Raumcodes als Zugangsschlüssel dienen
	public static generateRandomString(length: number): string {
		const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
		const values = crypto.getRandomValues(new Uint32Array(length));
		return Array.from(values, (value) => chars.charAt(value % chars.length)).join('');
	}
}
