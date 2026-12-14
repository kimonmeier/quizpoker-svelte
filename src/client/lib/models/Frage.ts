/// type statt interface, damit Frage in die Zeilen-Typen der DataTable passt
export type Frage = {
	id: string;
	frage: string;
	einheit?: string;
	hinweis_1?: string;
	hinweis_2?: string;
	answer?: string;
};
