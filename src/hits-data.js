  /* =====================================================================
     SONGS, AND THE FOUR CHORDS THEY GO ROUND ON
     Title, who made it known, the year, 2 if nearly everyone knows it, and one or two rows of four chords it uses, each chord as half steps
     above the key note. The rows of the older ones are taken from the McGill Billboard set (Burgoyne, Wild and Fujinaga 2011, CC0), the
     commonest four chords running in its verses and choruses. The newer ones are songs known for their progression, most of them from the
     lists Wikipedia keeps for I V vi IV and I vi IV V. Only the order of the chords is here, never a melody or a word.
     ===================================================================== */
  const RX_HITS = `Let It Be|The Beatles|1970|2|0 7 9m 5
Don’t Stop Believin’|Journey|1981|2|0 7 9m 5
Someone like You|Adele|2011|2|0 7 9m 5
No Woman, No Cry|Bob Marley|1974|2|0 7 9m 5
I’m Yours|Jason Mraz|2008|2|0 7 9m 5
Someone You Loved|Lewis Capaldi|2018|2|0 7 9m 5
Demons|Imagine Dragons|2012|2|0 7 9m 5
When I Come Around|Green Day|1994|2|0 7 9m 5
Paparazzi|Lady Gaga|2009|2|0 7 9m 5
Wrecking Ball|Miley Cyrus|2013|2|0 7 9m 5
Stick Season|Noah Kahan|2022|2|0 7 9m 5
All Too Well|Taylor Swift|2012|2|0 7 9m 5
Forever Young|Alphaville|1984|2|0 7 9m 5
Wagon Wheel|Old Crow Medicine Show|2004|2|0 7 9m 5
No One|Alicia Keys|2007|2|0 7 9m 5
Cruise|Florida Georgia Line|2012|2|0 7 9m 5
Girls Like You|Maroon 5|2018|2|0 7 9m 5
Flashlight|Jessie J|2015|2|0 7 9m 5
Where’d You Go|Fort Minor|2006|2|0 7 9m 5
Soul to Squeeze|Red Hot Chili Peppers|1993|2|0 7 9m 5
Runaway|Kanye West|2010|2|0 7 9m 5
Dammit|Blink-182|1997|2|0 7 9m 5
Glycerine|Bush|1994|2|0 7 9m 5
Wherever You Will Go|The Calling|2001|2|0 7 9m 5
Waka Waka (This Time for Africa)|Shakira|2010|2|0 7 9m 5
Good|Better Than Ezra|1995|2|0 7 9m 5
Tuesday’s Gone|Lynyrd Skynyrd|1973|2|0 7 9m 5
Beast of Burden|The Rolling Stones|1978|2|0 7 9m 5
Out of the Woods|Taylor Swift|2014|2|0 7 9m 5
One Day|Matisyahu|2008|2|0 7 9m 5
Peace of Mind|Boston|1976|2|9m 5 0 7
Africa|Toto|1982|2|9m 5 0 7
All of Me|John Legend|2013|2|9m 5 0 7
Despacito|Luis Fonsi|2017|2|9m 5 0 7
Numb|Linkin Park|2003|2|9m 5 0 7
Zombie|The Cranberries|1994|2|9m 5 0 7
Hello|Adele|2015|2|9m 5 0 7
Apologize|OneRepublic|2006|2|9m 5 0 7
Snow (Hey Oh)|Red Hot Chili Peppers|2006|2|9m 5 0 7
Otherside|Red Hot Chili Peppers|1999|2|9m 5 0 7
If I Were a Boy|Beyoncé|2008|2|9m 5 0 7
Poker Face|Lady Gaga|2008|2|9m 5 0 7
Stronger (What Doesn’t Kill You)|Kelly Clarkson|2011|2|9m 5 0 7
We Found Love|Rihanna|2011|2|9m 5 0 7
Save Tonight|Eagle-Eye Cherry|1997|2|9m 5 0 7
One of Us|Joan Osborne|1995|2|9m 5 0 7
Faded|Alan Walker|2015|2|9m 5 0 7
Cheap Thrills|Sia|2016|2|9m 5 0 7
Love the Way You Lie|Eminem and Rihanna|2010|2|9m 5 0 7
Say Something|A Great Big World|2013|2|9m 5 0 7
The Kids Aren’t Alright|The Offspring|1998|2|9m 5 0 7
Self Esteem|The Offspring|1994|2|9m 5 0 7
Hey Brother|Avicii|2013|2|9m 5 0 7
Burn|Ellie Goulding|2013|2|9m 5 0 7
Shivers|Ed Sheeran|2021|2|9m 5 0 7
Just a Dream|Nelly|2010|2|9m 5 0 7
Alone|Heart|1987|2|9m 5 0 7
My Happy Ending|Avril Lavigne|2004|2|9m 5 0 7
A New Day Has Come|Celine Dion|2002|2|9m 5 0 7
Bailando|Enrique Iglesias|2014|2|9m 5 0 7
Aïcha|Khaled|1996|2|9m 5 0 7
Building a Mystery|Sarah McLachlan|1997|2|9m 5 0 7
On the Floor|Jennifer Lopez|2011|2|9m 5 0 7
Give Me Everything|Pitbull|2011|2|9m 5 0 7
San Francisco (Be Sure to Wear Flowers in Your Hair)|Scott McKenzie|1967|2|9m 5 0 7
Umbrella|Rihanna|2007|2|5 0 7 9m
Anti-Hero|Taylor Swift|2022|2|5 0 7 9m
We Are Never Ever Getting Back Together|Taylor Swift|2012|2|5 0 7 9m
Breakeven|The Script|2008|2|5 0 7 9m
10,000 Reasons (Bless the Lord)|Matt Redman|2011|2|5 0 7 9m
Down|Jay Sean|2009|2|5 0 7 9m
Bad Blood|Taylor Swift|2014|2|5 0 7 9m
Stand by Me|Ben E. King|1961|2|0 9m 5 7
Every Breath You Take|The Police|1983|2|0 9m 5 7
Perfect|Ed Sheeran|2017|2|0 9m 5 7
Blank Space|Taylor Swift|2014|2|0 9m 5 7
Earth Angel|The Penguins|1954|2|0 9m 5 7
Crocodile Rock|Elton John|1972|2|0 9m 5 7
Eternal Flame|The Bangles|1989|2|0 9m 5 7
Octopus’s Garden|The Beatles|1969|2|0 9m 5 7
All I Have to Do Is Dream|The Everly Brothers|1958|2|0 9m 5 7
Runaround Sue|Dion|1961|2|0 9m 5 7
Please Mr. Postman|The Marvelettes|1961|2|0 9m 5 7
I Will Always Love You|Whitney Houston|1992|2|0 9m 5 7
Baby|Justin Bieber|2010|2|0 9m 5 7
Beautiful Girls|Sean Kingston|2007|2|0 9m 5 7
Me!|Taylor Swift|2019|2|0 9m 5 7
Million Reasons|Lady Gaga|2016|2|0 9m 5 7
We Are Young|Fun|2011|2|0 9m 5 7
I’m the One|DJ Khaled|2017|2|0 9m 5 7
Monster Mash|Bobby Pickett|1962|2|0 9m 5 7
Duke of Earl|Gene Chandler|1962|2|0 9m 5 7
In the Still of the Night|The Five Satins|1956|2|0 9m 5 7
Diana|Paul Anka|1957|2|0 9m 5 7
Donna|Ritchie Valens|1958|2|0 9m 5 7
This Magic Moment|The Drifters|1960|2|0 9m 5 7
Chain Gang|Sam Cooke|1960|2|0 9m 5 7
A Teenager in Love|Dion and the Belmonts|1959|2|0 9m 5 7
Why Do Fools Fall in Love|Frankie Lymon and the Teenagers|1956|2|0 9m 5 7
I’ll Make Love to You|Boyz II Men|1994|2|0 9m 5 7
I’ll Be Missing You|Puff Daddy and Faith Evans|1997|2|0 9m 5 7
Where Have All the Flowers Gone|Pete Seeger|1955|2|0 9m 5 7
Dear Future Husband|Meghan Trainor|2015|2|0 9m 5 7
Marvin Gaye|Charlie Puth|2015|2|0 9m 5 7
Heart and Soul|Hoagy Carmichael|1938|2|0 9m 5 7
Complicated|Avril Lavigne|2002|2|0 9m 5 7
Bleeding Love|Leona Lewis|2007|2|0 9m 5 7
Lollipop|The Chordettes|1958|2|0 9m 5 7
Blue Moon|The Marcels|1961|2|0 9m 5 7
Total Eclipse of the Heart|Bonnie Tyler|1983|2|0 9m 5 7
True Blue|Madonna|1986|2|0 9m 5 7
Friday|Rebecca Black|2011|2|0 9m 5 7
Twistin’ the Night Away|Sam Cooke|1962|2|0 9m 5 7
Oliver’s Army|Elvis Costello|1979|2|0 9m 5 7
We Go Together|John Travolta and Olivia Newton-John|1978|2|0 9m 5 7
Viva la Vida|Coldplay|2008|2|5 7 0 9m
Don’t Dream It’s Over|Crowded House|1986|2|5 7 0 9m;0 9m 5 4
Rude|Magic!|2013|2|5 7 0 9m
Just the Way You Are|Bruno Mars|2010|2|0 9m 5 0
More Than a Feeling|Boston|1976|2|0 5 9m 7
She Drives Me Crazy|Fine Young Cannibals|1988|2|0 5 9m 7
Can You Feel the Love Tonight|Elton John|1994|2|0 7 9m 5
You’re Beautiful|James Blunt|2005|2|0 7 9m 5
Let It Go|Idina Menzel|2013|2|0 7 9m 5
Love Story|Taylor Swift|2008|2|0 7 9m 5
Hey, Soul Sister|Train|2009|2|0 7 9m 5
Fight Song|Rachel Platten|2015|2|0 7 9m 5
Take On Me|a-ha|1985|2|0 7 9m 5;2m 7 0 5
Wake Me Up|Avicii|2013|2|9m 5 0 7
Kids|MGMT|2008|2|9m 5 0 7
Let Her Go|Passenger|2012|2|5 0 7 9m
Hallelujah|Leonard Cohen|1984|2|5 7 9m 5
Closer|The Chainsmokers|2016|2|5 7 9m 7
Counting Stars|OneRepublic|2013|2|9m 0 7 5
Take Me Home, Country Roads|John Denver|1971|2|0 9m 7 5
Photograph|Ed Sheeran|2014|2|0 9m 7 5
Two Princes|Spin Doctors|1991|2|0 9m 7 5
Fast Car|Tracy Chapman|1988|2|5 0 9m 7
Livin’ on a Prayer|Bon Jovi|1986|2|9m 5 7 0
Go Your Own Way|Fleetwood Mac|1976|2|9m 5 7 9m
My Heart Will Go On|Celine Dion|1997|2|9m 7 5 7
Halo|Beyoncé|2008|2|0 2m 9m 5
Firework|Katy Perry|2010|2|0 2m 9m 5
Irreplaceable|Beyoncé|2006|2|0 7 2m 5
You Belong with Me|Taylor Swift|2009|2|0 7 2m 5
Closing Time|Semisonic|1998|2|0 7 2m 5
I Gotta Feeling|The Black Eyed Peas|2009|2|0 5 9m 5
Chasing Cars|Snow Patrol|2006|2|0 7 5 0
Yellow|Coldplay|2000|2|0 7 5 0
22|Taylor Swift|2012|2|0 7 5 7
Under Pressure|Queen and David Bowie|1981|2|0 7 5 7
Piano Man|Billy Joel|1973|2|0 7 5 0
Hey Jude|The Beatles|1968|2|0 10 5 0
Sweet Child O’ Mine|Guns N’ Roses|1987|2|0 10 5 0
Royals|Lorde|2013|2|0 10 5 0
Imagine|John Lennon|1971|2|5 7 0 4
Creep|Radiohead|1992|2|0 4 5 5m
Build Me Up Buttercup|The Foundations|1968|2|0 4 5 7
Hey Ya!|OutKast|2003|2|0 5 7 9
Can’t Help Falling in Love|Elvis Presley|1961|2|0 4m 9m 5
Cruel Summer|Taylor Swift|2019|2|0 4m 9m 5
Somewhere over the Rainbow|Israel Kamakawiwoʻole|1993|2|0 4m 5 0
What a Wonderful World|Louis Armstrong|1967|2|0 4m 5 4m
Moon River|Audrey Hepburn|1961|2|0 9m 5 0
My Girl|The Temptations|1964|2|0 2m 5 7
Lean on Me|Bill Withers|1972|2|0 2m 4m 5
Like a Rolling Stone|Bob Dylan|1965|2|0 2m 4m 5
What’s Up?|4 Non Blondes|1993|2|0 2m 5 0
Bohemian Rhapsody|Queen|1975|2|0 9m 2m 7
Don’t Stop Me Now|Queen|1978|2|0 4m 9m 2m
Run-Around|Blues Traveler|1994|2|0 5 2m 7
Mr. Jones|Counting Crows|1993|2|9m 5 2m 7
Island in the Sun|Weezer|2001|2|9m 2m 7 0
Dynamite|BTS|2020|2|9m 2m 7 0
Flowers|Miley Cyrus|2023|2|9m 2m 7 0
Californication|Red Hot Chili Peppers|1999|2|0 7 2m 9m
Landslide|Fleetwood Mac|1975|2|5 0 2m 7
Summer of ’69|Bryan Adams|1984|2|9m 7 0 5
Free Bird|Lynyrd Skynyrd|1973|2|0 7 9m 10
Linger|The Cranberries|1993|2|0 7 10 5
Bitter Sweet Symphony|The Verve|1997|2|0 7m 10 5
Don’t Look Back in Anger|Oasis|1996|2|0 7 9m 4
Canon in D|Johann Pachelbel|about 1680|2|0 7 9m 4m;5 0 5 7
Memories|Maroon 5|2019|2|0 7 9m 4m
Basket Case|Green Day|1994|2|0 7 9m 4m
Brown Eyed Girl|Van Morrison|1967|2|0 5 0 7
American Pie|Don McLean|1971|2|0 5 0 7
La Bamba|Ritchie Valens|1958|2|0 5 7 0
Twist and Shout|The Beatles|1963|2|0 5 7 0
Good Riddance (Time of Your Life)|Green Day|1997|2|0 5 7 0
Here Comes the Sun|The Beatles|1969|2|0 5 7:7 0
Wild Thing|The Troggs|1966|2|0 5 7 5
Hang On Sloopy|The McCoys|1965|2|0 5 7 5
Good Lovin’|The Young Rascals|1966|2|0 5 7 5
Louie Louie|The Kingsmen|1963|2|0 5 7m 5
Wonderwall|Oasis|1995|2|0m 3 10 5
Mad World|Tears for Fears|1982|2|0m 3 10 5
Boulevard of Broken Dreams|Green Day|2004|2|0m 3 10 5
Radioactive|Imagine Dragons|2012|2|0m 3 10 5
Pumped Up Kicks|Foster the People|2010|2|0m 3 10 5
All Along the Watchtower|Jimi Hendrix|1968|2|0m 10 8 10
California Dreamin’|The Mamas & the Papas|1965|2|0m 10 8 10
Hit the Road Jack|Ray Charles|1961|2|0m 10 8 7:7
Runaway|Del Shannon|1961|2|0m 10 8 7
Sultans of Swing|Dire Straits|1978|2|0m 10 8 7
Stray Cat Strut|Stray Cats|1981|2|0m 10 8 7
Good Vibrations|The Beach Boys|1966|2|0m 10 8 7
Shape of You|Ed Sheeran|2017|2|0m 5m 8 10
Message in a Bottle|The Police|1979|2|0m 8 10 5m
Havana|Camila Cabello|2017|2|0m 8 7:7 0m
Sweet Dreams (Are Made of This)|Eurythmics|1983|2|0m 8 7 0m
Smooth|Santana|1999|2|0m 8 7:7 0m
Blinding Lights|The Weeknd|2019|2|0m 7m 10 5
The House of the Rising Sun|The Animals|1964|2|0m 3 5 8
Jolene|Dolly Parton|1973|2|0m 3 10 0m
Crazy|Gnarls Barkley|2006|2|0m 3 8 7
Say It Ain’t So|Weezer|1994|2|0m 7 8 3
...Baby One More Time|Britney Spears|1998|2|0m 7 3 5m
Hotel California|Eagles|1976|2|0m 7 10 5
I Will Survive|Gloria Gaynor|1978|2|0m 5m 10 3
Careless Whisper|George Michael|1984|2|0m 5m 8 7m
Fly Me to the Moon|Frank Sinatra|1964|2|9m7 2m7 7:7 0maj7
Autumn Leaves|Nat King Cole|1955|2|2m7 7:7 0maj7 5maj7
Red Red Wine|UB40|1984|2|0 5 7 5
The Twist|Chubby Checker|1962|1|7 5 0 7
Jessie’s Girl|Rick Springfield|1981|2|0 7 9 5;5 7 0 9m
What’s Love Got to Do with It|Tina Turner|1984|2|5 0 10 0;3 10 8 10
Here I Go Again|Whitesnake|1987|2|0 5 7 5;0 7 5 0
Kokomo|The Beach Boys|1988|2|0 7m 5 0;5m 0 2:7 7:7
Beat It|Michael Jackson|1983|2|8 10 0m 10
Breaking Up Is Hard to Do|Neil Sedaka|1976|1|0 9m 2m 7;0 4:7 9m 2:7
Play That Funky Music|Wild Cherry|1976|1|3:7 6:7 7:7 3:7
Another Brick in the Wall|Pink Floyd|1980|2|3 10 0m 3
Wake Me Up Before You Go-Go|Wham!|1984|2|0 4m 2m 0
Need You Tonight|INXS|1988|1|0 3 7m 0m;0 3 7m 0
Rhinestone Cowboy|Glen Campbell|1975|2|7 5 0 7
Maneater|Daryl Hall & John Oates|1983|2|5m 8 10 5m;5m 10 7:7 5m
Addicted to Love|Robert Palmer|1986|1|9m 5 0 9m
Maniac|Michael Sembello|1983|1|8 10 8 7;8 10:7 0m 8
Hello, Dolly!|Louis Armstrong|1964|1|7m 0:7 5 4:7
Got My Mind Set on You|George Harrison|1988|2|9m 4 9m 0;0 5 7 0
Karma Chameleon|Culture Club|1984|2|0 7 9m 0;0 4m 9m 0
Ghostbusters|Ray Parker Jr.|1984|2|0 10 5 0
The Joker|Steve Miller Band|1973|2|0 5 7 5
Rich Girl|Daryl Hall & John Oates|1977|2|0 4m 9m 0
True Colors|Cyndi Lauper|1986|2|9m 7 0 5;5 0 7 5
The Look|Roxette|1989|1|0 10 5 0;0 3 10 0
Venus|Bananarama|1986|2|8 7 7:7 0m
Best of My Love|Eagles|1975|1|0 7 5 4m
I Want You Back|The Jackson 5|1969|2|9m 0 5 0;0 7 9m 7
Will You Love Me Tomorrow|The Shirelles|1961|1|5 7 0 5;0 5 7 0
Sleep Walk|Santo & Johnny|1959|1|0 9m 5m 7
With or Without You|U2|1987|2|0 7 9m 5
Lovin’ You|Minnie Riperton|1975|1|5 4m 2m 0
Maggie May|Rod Stewart|1971|2|7 5 0 7;0 2 5 0
Annie’s Song|John Denver|1974|1|5 7 9m 5;0 4m 9m 7
50 Ways to Leave Your Lover|Paul Simon|1976|2|0m 7m 8 7:7;3 6 8 3
Invisible Touch|Genesis|1986|1|0 5 7 0;2 7 9 2
Saturday Night|Bay City Rollers|1975|1|5 0 2m 0;0 9m 5 7
Brandy (You’re a Fine Girl)|Looking Glass|1972|1|0 5 9m 2m;0 7 5 0
Come Together|The Beatles|1969|2|9 7 5 7
(Sittin’ On) The Dock of the Bay|Otis Redding|1968|2|0 4 5 2;0 2 0 9
Man in the Mirror|Michael Jackson|1988|2|0 5 7 0;0 5 2:7 7m
I’ll Take You There|The Staple Singers|1972|2|0 5 7 0
Honky Tonk Women|The Rolling Stones|1969|2|0 2 7 0
War|Edwin Starr|1970|1|0m 3 0 5
Happy Together|The Turtles|1967|2|0 7m 0 3
Love Me Do|The Beatles|1962|2|7 5 0 7
Love Train|The O’Jays|1973|1|0 2 5 7
The Sound of Silence|Simon & Garfunkel|1965|2|0 7 4m 7
Mrs. Robinson|Simon & Garfunkel|1968|2|7 0 5 2m
A Hard Day’s Night|The Beatles|1964|2|0 5 0 10;5 7 0 5
Help!|The Beatles|1965|2|9m 5 10 0
Eight Days a Week|The Beatles|1965|2|0 2 5 0
Gloria|Laura Branigan|1982|2|9m 2 7 0;5 7 5 0
Queen of Hearts|Juice Newton|1981|1|7 5 0 7;5 7 0 5
Last Kiss|J. Frank Wilson and the Cavaliers|1964|1|0 9m 5 7
When Will I Be Loved|Linda Ronstadt|1975|2|0 5 7 0
Somebody’s Watching Me|Rockwell|1984|2|0m 8 10 0m
Goodbye Yellow Brick Road|Elton John|1973|2|2m 5 7 0;10 7:7 0 10
Little Bit O’ Soul|The Music Explosion|1967|1|0 5 7 0
You’re the First, the Last, My Everything|Barry White|1974|1|5 5m 0 9:7;2m 7:7 4m 9m
Lyin’ Eyes|Eagles|1975|2|2m 5 0 2m;2m 5 0 5
Bad Moon Rising|Creedence Clearwater Revival|1969|2|0 7 5 0;5 0 7 5
Be My Baby|The Ronettes|1963|2|0 2m 7 0
Born to Be Wild|Steppenwolf|1968|2|3 5 0 3;5 3 0 5
You Don’t Own Me|Lesley Gore|1964|1|0m 5m 7:7 5m
Do You Want to Know a Secret|The Beatles|1964|1|0 4m 3m 2m;9m 5 7 9m
Do You Love Me|The Contours|1962|1|0 5 7 0
The Rose|Bette Midler|1980|1|0 7 5 7
Eye in the Sky|The Alan Parsons Project|1982|2|8 8m 0m 5:7
Jump (for My Love)|The Pointer Sisters|1984|1|0 5 7 0
If I Could Turn Back Time|Cher|1989|2|7 0 5 7
Every Little Thing She Does Is Magic|The Police|1981|2|8:7 10 5m 7m;8 10 0 8
In the Navy|Village People|1979|1|0 2m 7 0;2m 7 0 7
Take a Chance on Me|Abba|1978|2|9m 5 2m 7
Mony Mony|Tommy James|1968|2|0 5 7 0
Ain’t No Sunshine|Bill Withers|1971|2|0m 7m 10:7 0m;7m 5m 0m 7m
Wichita Lineman|Glen Campbell|1969|1|9m 4m 2 9;7 2 5 7
I Got You (I Feel Good)|James Brown|1965|2|7:7 5:7 0:7 7:7
We Are the Champions|Queen|1978|2|0 4m 5 9:7;2m 5m 4:7 2m
Hungry Eyes|Eric Carmen|1988|2|0 5 7 0
Easy|Commodores|1977|1|0 4m 2m 5
Night Moves|Bob Seger|1977|2|0 10 5 10
True|Spandau Ballet|1983|1|0 9m 5 4m
I Second That Emotion|Smokey Robinson & the Miracles|1968|1|0 7 5 0;0 5 7 0
Always on My Mind|Pet Shop Boys|1988|2|0 7 9m 7;7 0 5 7
Higher Ground|Stevie Wonder|1973|2|0:7 3 5 0:7
Unchained Melody|The Righteous Brothers|1965|2|0 9m 5 7;0 9m 7 0
Rescue Me|Fontella Bass|1965|1|0 5 7 0;0 5 10 7m
Sunshine of Your Love|Cream|1968|2|7 10 5 7
Get Together|The Youngbloods|1969|1|5 7 0 5
Come and Get Your Love|Redbone|1974|2|2m 7 0 9m
Love Is a Battlefield|Pat Benatar|1983|1|0m 10 7m 8
Lucille|Kenny Rogers|1977|1|2m 7:7 0 2m
Hooked on a Feeling|B.J. Thomas|1968|2|5m 0 7 5m;0 7 0:7 5
I Want a New Drug|Huey Lewis|1984|1|0:7 10 5 0:7
Everlasting Love|Carl Carlton|1974|2|7 4m 9m 0
I Drove All Night|Cyndi Lauper|1989|1|4m 5 0 9m;7 5 9m 7
My Hometown|Bruce Springsteen|1985|1|0 5 0 7;7 0 5 7
Time Is on My Side|The Rolling Stones|1964|1|0 5 7 0;9m 7 9m 2:7
Bust a Move|Young MC|1990|2|0 3 5 0
I Want You to Want Me|Cheap Trick|1979|2|0 7 9m 5;0 9m 5 0
Human Nature|Michael Jackson|1983|2|5 7 0 5;5 4m 2m 9m
Tainted Love|Soft Cell|1982|2|0 3 8 5;0 3 8 5m
Always Something There to Remind Me|Naked Eyes|1983|1|0 11 10 9;5 0 2m 5
Sweet Home Alabama|Lynyrd Skynyrd|1974|2|7 5 0 7;7 5 0 5
September|Earth, Wind & Fire|1979|2|9m 2:7 11m 4m;0 11m 9m 11m
The Long Run|Eagles|1980|1|0 5 0 7
Nowhere to Run|Martha & the Vandellas|1965|1|0 10 5 0
Magic Man|Heart|1976|1|3 10 0 3;10 0 3 5
Just a Friend|Biz Markie|1990|1|0 5 2m 7:7
Rock This Town|Stray Cats|1982|1|0 0:7 5 2:7;0 0:7 5:7 2:7
Burning Down the House|Talking Heads|1983|2|5 3 5 7
Rocky Mountain High|John Denver|1972|2|0 2m 5 7;5 7 0 5
Never Can Say Goodbye|Gloria Gaynor|1974|1|2 1 0 2;5 2m 7 5
I’ll Tumble 4 Ya|Culture Club|1983|1|4m 2m 0 4m
An Innocent Man|Billy Joel|1984|1|0 2m 5 7;0 5 0 2m
Maybe I’m Amazed|Paul McCartney & Wings|1977|1|10 5 0 7
Disco Inferno|The Trammps|1977|1|5 10 7m 0
Running on Empty|Jackson Browne|1978|1|5 0 7 5;5 7 5 0
Daydream Believer|Anne Murray|1980|2|0 2m 0 5;0 9m 2:7 7
If I Can Dream|Elvis Presley|1968|1|0 9m 5 0;0 10 0:7 5
Walking in Memphis|Marc Cohn|1991|2|5 7 0 9;5 7 0 9m
Back in the High Life Again|Steve Winwood|1987|1|0 5 0 7;0 7:7 0 5
Fernando|Abba|1976|2|0 9m 2m 7
Money|Pink Floyd|1973|2|7m 6 5m 0m
Waiting on a Friend|The Rolling Stones|1982|1|0 2m 5 0;9m 5 7 0
A Hazy Shade of Winter|Simon & Garfunkel|1966|1|0m 10:7 8:7 7:7
Unforgettable|Natalie Cole|1991|1|2m 5m 0 10
Knowing Me, Knowing You|Abba|1977|2|0 4m 5 7;7 0 5 7
Modern Love|David Bowie|1983|2|0 2 4m 5
Summertime Blues|Blue Cheer|1968|2|0 5 7 0
Riders on the Storm|The Doors|1971|1|0m 2m 3 2m;5m 7m 8 10
I Saw Her Standing There|The Beatles|1964|2|0:7 5:7 8 0:7
The Best|Tina Turner|1989|2|9m 5 9m 7
The Thrill Is Gone|B.B. King|1970|2|8 7:7 0m 8;8 7 7:7 0m
I Want You|Marvin Gaye|1976|1|0m 5m 7m 0m;8 7m 0m 5m
On the Road Again|Canned Heat|1968|1|0:7 0 3 5
Teach Your Children|Crosby, Stills, Nash & Young|1970|1|0 9m 5 7
It’s Only Rock ’N Roll (But I Like It)|The Rolling Stones|1974|1|0 5 3 0;5 0 5 10
Southern Cross|Crosby, Stills & Nash|1982|1|0 10 5 0;0 5 7 0
Pinball Wizard|The Who|1969|2|9 7 0 2;2 4 9 2
D’yer Mak’er|Led Zeppelin|1973|2|0 9m 5 7
My Way|Elvis Presley|1977|2|0 4m 7m 9;0 0:7 5 5m
You Can Call Me Al|Paul Simon|1986|2|0 7 5 7
In My Room|The Beach Boys|1963|1|0 10 0 9m;2m 10 7 0
One Way or Another|Blondie|1979|2|5 9m 7 4m;5 7 9m 2m
Levon|Elton John|1971|1|7 9m 4m 5;5 0 5 7
I Can’t Drive 55|Sammy Hagar|1984|1|0 3 5 3;0 3 5 0
Willie and the Hand Jive|Eric Clapton|1974|1|5 3 0 5;5 0 7:7 5
Honey, Honey|Abba|1974|1|0 9m 5 7
Wild Horses|The Rolling Stones|1971|2|2m 5 7 0
You’ve Got a Friend|Roberta Flack and Donny Hathaway|1971|2|0 5 10 5
Chiquitita|Abba|1979|2|7 5 7 0
Running Up That Hill|Kate Bush|1985|2|8 10 0m 8
Lovely Day|Bill Withers|1978|2|0 9m 5 8
Already Gone|Eagles|1974|1|0 7 5 0
Crazy on You|Heart|1976|1|0m 10 8 0m;0m 8 10 0m
White Wedding|Billy Idol|1983|2|0m 5 3 0m;0m 10 5 0m
Country Road|James Taylor|1971|1|0 10 5 0
Trampled Under Foot|Led Zeppelin|1975|1|3:7 5:7 8:7 10:7
Paradise by the Dashboard Light|Meat Loaf|1978|1|5 0 7 0;5 0 10 5
Just Like Heaven|The Cure|1988|2|0 7 2m 5
Pretty in Pink|Psychedelic Furs|1986|2|0 2m 7 0;0 5 7 0
Rebel Yell|Billy Idol|1984|2|3 8 5m 3
Lambada|Kaoma|1990|1|0m 8 10 3
It’s Raining Men|The Weather Girls|1983|2|8 10 7 0m;8 5m 7:7 8
Lucky Man|Emerson, Lake & Palmer|1971|1|2m 9m 7 2m
Baby Can I Hold You|Tracy Chapman|1989|1|0 2m 5 0
Not Fade Away|The Rolling Stones|1964|1|0 5 10 5
People Get Ready|Jeff Beck and Rod Stewart|1985|1|0 9m 5 0
There She Goes|The La’s|1988|2|0 7 5 0;0 7 5 7
Ob-La-Di, Ob-La-Da|The Beatles|1968|2|0 4m 9m 0
Over the Hills and Far Away|Led Zeppelin|1973|1|0 2 0 7;0 7 5 0
The Spirit of Radio|Rush|1980|1|0 7 4m 5
And She Was|Talking Heads|1985|2|0 5 10 5;6 1 8 1
Time for Me to Fly|REO Speedwagon|1980|1|7 5 0 7;0 5 7 5
I Put a Spell on You|Creedence Clearwater Revival|1968|2|0m 5m 8 0m;0m 7:7 0m 5m
Surrender|Cheap Trick|1978|1|0 9m 7 5;1 8 6 1
You’ve Got Another Thing Comin’|Judas Priest|1982|1|0m 3 5 0m;0 5 0 3
With a Little Help from My Friends|Joe Cocker|1968|2|0 7 2m 7;10 5 0 10
Mr. Bojangles|Jerry Jeff Walker|1968|2|5 0 4 5
The Look of Love|Isaac Hayes|1971|1|0m 7m 8 0m;8 7m 0m 5:7
Sugar Magnolia|Grateful Dead|1973|1|0 5 0 10;0 4m 9m 7
Nick of Time|Bonnie Raitt|1990|1|2m 0 5 0;2m 0 4:7 9m
Dandelion|The Rolling Stones|1967|1|0 9m 5 2:7
Eight Miles High|The Byrds|1966|1|0m 2m 0m 10;3 10 8 3
Only Sixteen|Dr. Hook|1976|1|0 5 7 5
Two Hearts|Phil Collins|1989|1|5 7 0 5
He’s a Rebel|The Crystals|1962|1|0 9m 0 7:7;5 4 9m 5
Live to Tell|Madonna|1986|1|10 5m 10 0m;3 7m 8 3
Amanda|Boston|1986|1|0 9m 4m 5;9m 2m 7 9m
The Night Chicago Died|Paper Lace|1974|1|2m 7 0 2m
Philadelphia Freedom|Elton John|1975|1|0 5 3 10;5 4m 2m 5
You Make Me Feel Like Dancing|Leo Sayer|1977|1|0 9m 2m 7:7;0 9m 2m 7
The Battle of New Orleans|Johnny Horton|1959|1|0 5 7:7 0
Three Times a Lady|Commodores|1978|1|0 7 5 7;0 7 10 5
Still|Commodores|1980|1|5 2m 7 0;0 5 7 0
Quarter to Three|Gary U.S. Bonds|1961|1|5 7 0 5
Everybody Loves Somebody|Dean Martin|1964|1|0 4m 3m 2m;0 5 9:7 2m
People Got to Be Free|The Rascals|1968|1|5 0 7 0;0 7 9m 4m
Hey! Baby|Bruce Channel|1962|1|0 9:7 2m 7:7
(You’re My) Soul and Inspiration|The Righteous Brothers|1966|1|0 5 7 0;0 4m 5 7
Right Here, Right Now|Jesus Jones|1991|1|0 2 5 0
Dancing Machine|The Jackson 5|1974|1|0m 5:7 10 5:7;0 3 5 0m
Bird Dog|The Everly Brothers|1958|1|0 5 10 7:7
Handy Man|Jimmy Jones|1960|1|5 7 0 7:7
We Don’t Need Another Hero|Tina Turner|1985|1|2m 7 2 2m;5 7 2m 5
After the Love Has Gone|Earth, Wind & Fire|1979|1|0m 5m 10m 8;8m 6 8m 10m
All Those Years Ago|George Harrison|1981|1|0 4m 2m 5m;7 0 2m 7
Hair|The Cowsills|1969|1|0m 8 0m 3;7m 3 7m 10
Cry Like a Baby|The Box Tops|1968|1|5 7 5 0
Sweet Soul Music|Arthur Conley|1967|1|5 9m 7 5
She’s a Lady|Tom Jones|1971|1|2m 7 0 2m;2m 7 9m 2m
Ruby Baby|Dion|1963|1|7:7 5:7 0 7:7
What Have I Done to Deserve This?|Pet Shop Boys and Dusty Springfield|1988|1|5 4m 9m 5
Treat Her Right|Roy Head|1965|1|7:7 5:7 0:7 7:7
Motownphilly|Boyz II Men|1991|1|0m 8 7:7 0m
Harden My Heart|Quarterflash|1982|1|8 10 0m 10;0m 8 10 8
Sukiyaki|A Taste Of Honey|1981|1|0 5 4 0
Last Dance|Donna Summer|1978|1|0 5 0 7;5 7 4m 9m
She Bop|Cyndi Lauper|1984|1|5m 3 8 5m;10 7:7 0m 10
If You Love Somebody Set Them Free|Sting|1985|1|9m 5:7 0m 9m;5m 3 10 5m
Good Morning Starshine|Oliver|1969|1|0 2m 7:7 2m;5 4:7 9m 2m
The Little Old Lady from Pasadena|Jan & Dean|1964|1|0 7:7 2 7:7;0 5 2 10
Sara Smile|Daryl Hall & John Oates|1976|1|0m 7m 5m 10;0m 7m 8 7
Cruisin’|Smokey Robinson|1979|1|0 5 10 7:7
Sweet Nothin’s|Brenda Lee|1960|1|7 5 0 7
25 or 6 to 4|Chicago|1970|1|0m 8 7:7 0m
Get Ready|Rare Earth|1970|1|0 5 3 0
That Girl|Stevie Wonder|1982|1|7m 5 10 1m
Freeze-Frame|The J. Geils Band|1982|1|0 10 5 0;7 8 9 8
I Wish It Would Rain|The Temptations|1968|1|7:7 5 0 5
The Bitch Is Back|Elton John|1974|1|10 5 0 10;0 10 5 0
Abraham, Martin and John|Dion|1968|1|0 4m 2m 5;0 2m 4m 7:7
If|Bread|1971|1|0 7 0 5;5m 0 5m 7:7
Galveston|Glen Campbell|1969|1|0 5 7 0;0 0:7 5 2m
(Marie’s the Name) His Latest Flame|Elvis Presley|1961|1|5 7 0 9m
She’s a Woman|The Beatles|1964|1|0:7 5:7 0:7 7:7;7:7 5:7 0:7 7:7
Shake Your Groove Thing|Peaches & Herb|1978|1|0 0m 2m 0
Lookin’ for Love|Johnny Lee|1980|1|5 0 7 5;5 2m 4 5
All Through the Night|Cyndi Lauper|1984|1|0 9m 5 2m
Against the Wind|Bob Seger|1980|1|9m 7 0 9m;9m 7 5 7
Back Home Again|John Denver|1974|1|5 7 0 5
Little Sister|Elvis Presley|1961|1|7 8 7 0
Never Knew Love Like This Before|Stephanie Mills|1980|1|5 4m 9m 2m;0 5 7 4m
Devil Woman|Cliff Richard|1976|1|0m 8 10 0m;0 5 3 10
Some Like It Hot|The Power Station|1985|1|0m 8 10 0m
Crying Time|Ray Charles|1965|1|0:7 5 7 7:7;0 7:7 2m 7:7
Those Lazy-Hazy-Crazy Days of Summer|Nat King Cole|1963|1|7:7 7 7:7 0
Standing in the Shadows of Love|Four Tops|1967|1|0m 0 8 7;8 10m 3 8
Something About You|Level 42|1986|1|8 10 0 2m;0 9m 10 7m
We Don’t Talk Anymore|Cliff Richard|1979|1|0 9m 4m 0;5 2m 0 5
Private Dancer|Tina Turner|1985|1|9m 4m 5 9m;9m 7 5 7
Stoned Love|The Supremes|1970|1|0 9m 2m 0
Does Anybody Really Know What Time It Is?|Chicago|1970|1|0 10 3 8;7 9m 10 9m
Tumbling Dice|The Rolling Stones|1972|1|5 0 7 5
Let the Music Play|Shannon|1984|1|0m 8 10 0m
Sweet Love|Anita Baker|1986|1|0 5m 8 10:7
After the Lovin’|Engelbert Humperdinck|1977|1|2m 10 7 2m;3m 5m 3m 8:7
Blue Jean|David Bowie|1984|1|10 0 10 5
Ebony Eyes|The Everly Brothers|1961|1|5 0 7:7 5
If I Were a Carpenter|Bobby Darin|1966|1|0 10 5 0;10 5 0 10
Carrie-Anne|The Hollies|1967|1|0 5 7:7 0
Heart Full of Soul|The Yardbirds|1965|1|0m 5 8 3;0 3 5 0
Twilight Zone|Golden Earring|1983|1|8 5 0 8
Tuff Enuff|The Fabulous Thunderbirds|1986|1|0 3 5 0
It’s Only Make Believe|Glen Campbell|1970|1|0 9m 5 7;5 7 0 5
For the Good Times|Ray Price|1970|1|2m 7:7 0 2m;5 7:7 0 5
Spirits in the Material World|The Police|1982|1|0m 10 7m 0m;5 10 3 5
Never My Love|The 5th Dimension|1971|1|0 7 10 5;9m 0 5 0
Tarzan Boy|Baltimora|1985|1|0 7 9m 5;9m 5 7 9m
Behind Closed Doors|Charlie Rich|1973|1|7 0 2:7 7;0 2:7 7 0
Through the Years|Kenny Rogers|1981|1|0 9 9m 2m;4m 9:7 2m 7
Misunderstanding|Genesis|1980|1|2m 4m 2m 9m
Surfin’ Safari|The Beach Boys|1962|1|0 5 7 0;7 5 2 7
Dance Hall Days|Wang Chung|1984|1|5 0 7 5;5 0 7:7 5
Born to Be Alive|Patrick Hernandez|1979|1|9m 10 9m 0;9m 7 5 9m
The Stroke|Billy Squier|1981|1|5 0 5 7;10 0m 5 3
When It’s Love|Van Halen|1988|1|0 7 9m 2;0 3 5 7m
Come Monday|Jimmy Buffett|1974|1|0 5 7 0;0 4m 5 7
Amie|Pure Prairie League|1975|1|0 10 5 0
Going to a Go-Go|The Rolling Stones|1982|1|0 10 5 0
Flesh for Fantasy|Billy Idol|1984|1|5 0 10 0;8 10 0m 8
Gotta Serve Somebody|Bob Dylan|1979|1|7:7 5:7 0m 7:7
Heartbreaker|Pat Benatar|1979|1|0m 2m 3 5;0m 3 5 8
Last Child|Aerosmith|1976|1|0:7 10 5 0:7
Dream Police|Cheap Trick|1979|1|0 7 5 0;2m 9m 10 5
Let’s Work Together|Canned Heat|1970|1|7:7 5:7 0 7:7
Could I Have This Dance|Anne Murray|1980|1|0 0:7 5 5m;0 0:7 5 7
You Took the Words Right Out of My Mouth|Meat Loaf|1978|1|5 0 10 0;0 5 10 2m
I Don’t Want to Spoil the Party|The Beatles|1965|1|9m 4 2m 7;9m 2 5 7
Till the End of the Day|The Kinks|1966|1|3 5 8 7;10 0 3 10
Fever|Rita Coolidge|1973|2|0m 8:7 7:7 0m
Breezin’|George Benson|1976|1|0 9m 2m 7
Shadow Dancing|Andy Gibb|1978|1|5m 10:7 3 0m;0m 10 8 7:7
Hold On|Wilson Phillips|1990|2|0 5 7 0;0 7 5 7
Don’t Leave Me This Way|Thelma Houston|1977|1|0 10 5 0;0m 5 10 10:7
Kiss on My List|Daryl Hall & John Oates|1981|1|0 7 9m 7;0m 5m 8 10
If I Can’t Have You|Yvonne Elliman|1978|1|9m 7 4m 9m;0 5m 0 7
Torn Between Two Lovers|Mary MacGregor|1976|1|2m 7:7 0 2m;2m 7:7 4m 9:7
I Adore Mi Amor|Color Me Badd|1991|1|0 3 5:7 0;0m 5m 7m 0m
With a Little Luck|Paul McCartney & Wings|1978|1|2m 9:7 10 2m
I Can Help|Billy Swan|1974|1|7 10 5 7
My Love|Paul McCartney & Wings|1973|1|0 2m 5 0;5 4m 9:7 5
Feel Like Makin’ Love|Roberta Flack|1974|1|2m 7 0 10:7;5 4m 2m 9m
One Bad Apple|The Osmonds|1971|1|0 7:7 9m 7:7;0 5 2m 7
I Just Can’t Stop Loving You|Michael Jackson and Siedah Garrett|1987|1|7m 5m 3 7:7
He’s So Shy|Pointer Sisters|1980|1|5m 8 10 5m
Reminiscing|Little River Band|1978|1|5 10:7 9:7 5;5 8:7 0 5
I Don’t Need You|Kenny Rogers|1981|1|0 7 5 0;7 5 7 7:7
It Keeps Right on A-Hurtin’|Johnny Tillotson|1962|1|7:7 0 5 0;7:7 5 0 7:7
Baby Workout|Jackie Wilson|1963|1|7:7 5:7 0:7 7:7
Old Days|Chicago|1975|1|5 4m 7 5;0 4m 5 0
I Cried a Tear|LaVern Baker|1959|1|0 0:7 5 0
Hocus Pocus|Focus|1973|1|0 7 8 3;0 7 8 5
Is That All There Is|Peggy Lee|1969|1|0m 3m 10 0m`;
