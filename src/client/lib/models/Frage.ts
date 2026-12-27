export type Frage = {
	id: string;
	frage: string;
	einheit?: string;
	hinweis_1?: string;
	hinweis_2?: string;
	answer?: string;
	/// Vom Gamemaster schon gespielt
	played?: boolean;
};
