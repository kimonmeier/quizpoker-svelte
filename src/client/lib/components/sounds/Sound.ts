import { type HowlOptions, Howl } from 'howler';
import type { Readable } from 'svelte/store';

type SoundSource = HowlOptions['src'];
type SoundOptions = Omit<HowlOptions, 'src'>;

/**
 * A class representing a synthetic sound.
 */
export class Sound {
	private src: SoundSource;
	private options?: SoundOptions;
	private howl!: Howl;

	/**
	 * Creates a new SyntheticSound instance.
	 * @param options The options for the sound.
	 */
	constructor(
		src: SoundSource,
		volumeStore: Readable<number> | undefined,
		options: SoundOptions = {}
	) {
		this.src = src;
		this.options = options;

		this.create().then(() => {
			volumeStore?.subscribe((value) => {
				this.howl.volume(value);
			});
		});
	}

	/**
	 * Creates the Howl instance for the sound.
	 */
	private async create() {
		const { loop, volume } = this.options!;
		const sound: Howl = new Howl({
			src: this.src,
			loop: loop || false,
			volume: volume || 1,
			...this.options
		});

		this.howl = sound;
	}

	/**
	 * Updates the options for the sound.
	 * @param options The new options for the sound.
	 */
	update(options = this.options) {
		this.unload();
		this.options = options;
		this.create();
	}

	/**
	 * Destroys the sound instance.
	 */
	destroy() {
		this.stop();
		this.unload();
	}

	/**
	 * Plays the sound.
	 */
	play() {
		this.howl.play();
	}

	/**
	 * Stops the sound.
	 */
	stop() {
		this.howl.stop();
	}

	/**
	 * Unloads the sound.
	 */
	private unload() {
		this.howl.unload();
	}
}
