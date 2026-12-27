import { describe, expect, it } from 'vitest';
import { allTracksOfArtist, profileTracksOf, setProfileTracks } from './profileTracks';
import { genreById, tracksOfArtist } from './types';

const star = genreById.darkprog;
const known = star.tracks.find((t) => t.youtube && star.artists.includes(t.artist))!;

describe('profile tracks', () => {
  it('show on the star and the satellite, only when the player can play them', () => {
    star.artists.push('Wulfelius');
    setProfileTracks({ Wulfelius: [
      { title: 'The Gloom', url: 'https://www.youtube.com/watch?v=37H53d98M1g' },
      { title: 'Crypt', url: 'https://soundcloud.com/wulfelius/crypt?utm_source=clipboard' },
      { title: 'On Bandcamp', url: 'https://wulfelius.bandcamp.com/track/x' },
    ] });
    const shown = [
      { artist: 'Wulfelius', title: 'The Gloom', youtube: '37H53d98M1g' },
      { artist: 'Wulfelius', title: 'Crypt', soundcloud: 'https://soundcloud.com/wulfelius/crypt' },
    ];
    expect(allTracksOfArtist('Wulfelius')).toEqual(shown);
    expect(profileTracksOf(star)).toEqual(shown);
    expect(profileTracksOf(genreById.goa)).toEqual([]);
    // Not key tracks: the quiz and the producers list don't see them
    expect(tracksOfArtist('Wulfelius')).toEqual([]);
    star.artists.pop();
  });

  it('leave out a track the star has already', () => {
    setProfileTracks({ [known.artist]: [
      { title: 'Another title', url: `https://youtu.be/${known.youtube}` },
      { title: known.title.toUpperCase(), url: 'https://youtu.be/AAAAAAAAAAA' },
    ] });
    expect(profileTracksOf(star)).toEqual([]);
    expect(allTracksOfArtist(known.artist)).toEqual(tracksOfArtist(known.artist));
  });
});
