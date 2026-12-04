import {rawToEscapedContent} from '../helpers/input-transform.helpers';
import FontPrecursor from '../prototypo.js/precursor/FontPrecursor';

interface AltSource {
	tags?: unknown[];
	characterName?: string;
	unicode?: string;
	glyphName?: string;
	relatedGlyphs?: unknown[];
}

interface AltGlyph {
	src?: AltSource;
	name?: string;
	altImg?: unknown;
}

export function mapGlyphForApp(glyph: AltGlyph[]): Array<{
	src: {
		tags: unknown[];
		characterName: string;
		unicode: string;
		glyphName: string;
		relatedGlyphs: unknown[];
	};
	name: AltGlyph['name'];
	altImg: AltGlyph['altImg'];
}> {
	return glyph.map(alt => ({
		src: {
			tags: (alt.src && alt.src.tags) || [],
			characterName: (alt.src && alt.src.characterName) || '',
			unicode: (alt.src && alt.src.unicode) || '',
			glyphName: (alt.src && alt.src.glyphName) || '',
			relatedGlyphs: (alt.src && alt.src.relatedGlyphs) || [],
		},
		name: alt.name,
		altImg: alt.altImg,
	}));
}
